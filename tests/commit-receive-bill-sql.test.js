// Runs migration 096 (commit_receive_bill) in an in-process Postgres
// (PGlite) against small stand-ins for the tables and the two RPCs it calls,
// so the bill rules and the all-or-nothing behaviour are checked for real.
//
// Stubs: create_stock_movement_with_items (header + items + stock; fails on
// invoice FAIL000000) and upsert_tiktok_inventory_mapping (fails on sku BAD).
// The real permission guard (apply_perm_guard) is a no-op here.

import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const MIGRATION = readFileSync(
  new URL('../supabase-migrations/096_commit_receive_bill.sql', import.meta.url),
  'utf8',
).replace(/NOTIFY pgrst[^;]*;/, '');

const SETUP = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE public.test_ctx (uid uuid);
INSERT INTO public.test_ctx VALUES ('00000000-0000-0000-0000-000000000001');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT uid FROM public.test_ctx $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{"role":"authenticated"}'::jsonb $$;

CREATE TABLE public.products (id bigserial PRIMARY KEY, name text NOT NULL, barcode text UNIQUE,
  cost_price numeric(10,2) DEFAULT 0, retail_price numeric(10,2) DEFAULT 0, current_stock int DEFAULT 0);
CREATE TABLE public.receive_orders (id bigserial PRIMARY KEY, receive_date timestamptz DEFAULT now(),
  supplier_invoice_no text, voided_at timestamptz, total_value numeric, created_via text);
CREATE TABLE public.receive_order_items (id bigserial PRIMARY KEY, receive_order_id bigint, product_id bigint,
  product_name text, quantity int, unit_price numeric);
CREATE TABLE public.tiktok_product_mappings (tiktok_sku_id text PRIMARY KEY, product_id bigint);
CREATE TABLE public.rpc_perm_guards (fn_name text PRIMARY KEY, perm text, arg_name text, arg_perms jsonb);
CREATE FUNCTION public.apply_perm_guard(p text) RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;

CREATE FUNCTION public.create_stock_movement_with_items(p_kind text, p_header jsonb, p_items jsonb)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_id bigint; r jsonb;
BEGIN
  IF p_header->>'supplier_invoice_no' = 'FAIL000000' THEN RAISE EXCEPTION 'boom'; END IF;
  INSERT INTO receive_orders (supplier_invoice_no, total_value, created_via)
  VALUES (p_header->>'supplier_invoice_no', (p_header->>'total_value')::numeric, p_header->>'created_via')
  RETURNING id INTO v_id;
  INSERT INTO receive_order_items (receive_order_id, product_id, product_name, quantity, unit_price)
  SELECT v_id, (i->>'product_id')::bigint, i->>'product_name', (i->>'quantity')::int, (i->>'unit_price')::numeric
  FROM jsonb_array_elements(p_items) i;
  UPDATE products p SET current_stock = p.current_stock + (i->>'quantity')::int
  FROM jsonb_array_elements(p_items) i WHERE p.id = (i->>'product_id')::bigint;
  SELECT to_jsonb(t) INTO r FROM receive_orders t WHERE id = v_id;
  RETURN r;
END $$;

CREATE FUNCTION public.upsert_tiktok_inventory_mapping(p_tiktok_sku_id text, p_product_id bigint,
  p_tiktok_product_id text, p_seller_sku text DEFAULT NULL, p_tiktok_product_name text DEFAULT NULL,
  p_warehouse_id text DEFAULT NULL, p_image_url text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql AS $$
BEGIN
  IF p_tiktok_sku_id = 'BAD' THEN RAISE EXCEPTION 'Only admin'; END IF;
  INSERT INTO tiktok_product_mappings VALUES (p_tiktok_sku_id, p_product_id)
  ON CONFLICT (tiktok_sku_id) DO UPDATE SET product_id = EXCLUDED.product_id;
  RETURN '{"ok":true}';
END $$;

INSERT INTO products (name, barcode, cost_price, retail_price, current_stock) VALUES
  ('GA-2100-1ADR', '4549526241697', 2016, 4800, 8),     -- id 1
  ('GM-2100-1ADR', '4549526307027', 3780, 9000, 4),     -- id 2
  ('GMC-2500D-1ADR', NULL, 6450, 12900, 0);             -- id 3 (no barcode on file)
INSERT INTO receive_orders (supplier_invoice_no) VALUES ('1312365000');
INSERT INTO receive_orders (supplier_invoice_no, voided_at) VALUES ('1312365001', now());
`;

let db;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(SETUP);
  await db.exec(MIGRATION);
});

const hdr = (inv) => ({ supplier_invoice_no: inv, total_value: 1, created_via: 'json_cmg' });

async function commit(bill) {
  try {
    const r = await db.query('SELECT public.commit_receive_bill($1::jsonb) AS r', [JSON.stringify(bill)]);
    return { ok: true, r: r.rows[0].r };
  } catch (e) {
    return { ok: false, err: e.message };
  }
}

const one = async (sql) => (await db.query(sql)).rows[0];
const snapshot = async () =>
  one(`SELECT (SELECT count(*) FROM products)::int AS products,
              (SELECT count(*) FROM receive_orders)::int AS orders,
              (SELECT sum(current_stock) FROM products)::int AS stock,
              (SELECT count(*) FROM tiktok_product_mappings)::int AS mappings`);

async function expectRefused(bill, pattern) {
  const before = await snapshot();
  const res = await commit(bill);
  expect(res.ok).toBe(false);
  expect(res.err).toMatch(pattern);
  expect(await snapshot()).toEqual(before);
}

describe('commit_receive_bill — saves', () => {
  it('existing + new product + mappings in one call; a failed mapping does not undo the receive', async () => {
    const res = await commit({ header: hdr('1312365296'), lines: [
      { product_id: 1, bill_barcode: '4549526241697', quantity: 5, unit_price: 2016,
        mapping: { tiktok_sku_id: 'SKU-A', seller_sku: 'GA-2100-1A' } },
      { product_id: 2, quantity: 2, unit_price: 3780, mapping: { tiktok_sku_id: 'BAD' } },
      { new_product: { name: 'DW-5900MTM-8DR', barcode: '4549526415326', retail_price: 5200 },
        bill_barcode: '4549526415326', quantity: 5, unit_price: 2184 },
    ] });
    expect(res.ok).toBe(true);
    const [a, b, c] = res.r.lines;
    expect(a).toMatchObject({ product_id: 1, created: false, stock_after: 13, mapping: 'saved' });
    expect(b).toMatchObject({ product_id: 2, stock_after: 6, mapping: 'failed' });
    expect(b.mapping_error).toMatch(/Only admin/);
    expect(c).toMatchObject({ created: true, stock_after: 5, mapping: 'none', product_name: 'DW-5900MTM-8DR' });
    expect(res.r.created_product_ids).toHaveLength(1);
    expect(res.r.receive_order.supplier_invoice_no).toBe('1312365296');

    const p = await one("SELECT cost_price::float, retail_price::float, current_stock FROM products WHERE name = 'DW-5900MTM-8DR'");
    expect(p).toEqual({ cost_price: 2184, retail_price: 5200, current_stock: 5 });
    expect((await one('SELECT count(*)::int n FROM receive_order_items')).n).toBe(3);
    expect((await one('SELECT count(*)::int n FROM tiktok_product_mappings')).n).toBe(1);
  });

  it('a product with no barcode on file is not blocked by the bill barcode', async () => {
    const res = await commit({ header: hdr('1312365291'), lines: [
      { product_id: 3, bill_barcode: '4549526429484', quantity: 2, unit_price: 6450.0 },
    ] });
    expect(res.ok).toBe(true);
  });

  it('an invoice number that only exists on a voided receive can be used again', async () => {
    const res = await commit({ header: hdr('1312365001'), lines: [{ product_id: 1, quantity: 1, unit_price: 10 }] });
    expect(res.ok).toBe(true);
  });

  it('re-running the migration keeps one guard row', async () => {
    await db.exec(MIGRATION);
    expect((await one("SELECT count(*)::int n FROM rpc_perm_guards WHERE fn_name = 'commit_receive_bill'")).n).toBe(1);
  });
});

describe('commit_receive_bill — refuses and leaves nothing behind', () => {
  it('duplicate invoice', () =>
    expectRefused({ header: hdr('1312365000'), lines: [{ product_id: 1, quantity: 1, unit_price: 10 }] }, /ถูกใช้แล้ว/));

  it('zero-price line (watch box / gift at 0.00)', () =>
    expectRefused({ header: hdr('1312365270'), lines: [
      { product_id: 1, quantity: 5, unit_price: 2016 },
      { new_product: { name: '9CE ACC CASIO ECO WATCH BOX', barcode: '2208850065806', retail_price: 1 },
        quantity: 1700, unit_price: 0 },
    ] }, /เป็น 0/));

  it('zero quantity', () =>
    expectRefused({ header: hdr('1312365102'), lines: [{ product_id: 1, quantity: 0, unit_price: 10 }] }, /เป็น 0/));

  it('new product without a retail price', () =>
    expectRefused({ header: hdr('1312365104'), lines: [
      { new_product: { name: 'Y-NEW', barcode: null, retail_price: 0 }, quantity: 1, unit_price: 10 },
    ] }, /ราคาป้าย/));

  it('new product whose name already exists (any case)', () =>
    expectRefused({ header: hdr('1312365109'), lines: [
      { new_product: { name: 'ga-2100-1adr', barcode: '9990000000009', retail_price: 4800 }, quantity: 1, unit_price: 10 },
    ] }, /มีสินค้า "GA-2100-1ADR" ในระบบแล้ว/));

  it('new product whose barcode already exists', () =>
    expectRefused({ header: hdr('1312365100'), lines: [
      { new_product: { name: 'X-NEW', barcode: '4549526241697', retail_price: 100 }, quantity: 1, unit_price: 10 },
    ] }, /มีในระบบอยู่แล้ว/));

  it('new product barcode different from the bill', () =>
    expectRefused({ header: hdr('1312365110'), lines: [
      { new_product: { name: 'EFR-539G-2AVUDR', barcode: '4549526435493', retail_price: 7800 },
        bill_barcode: '4549526435492', quantity: 5, unit_price: 3276 },
    ] }, /ไม่ตรงกับบิล/));

  it('new product left without the barcode the bill printed', () =>
    expectRefused({ header: hdr('1312365111'), lines: [
      { new_product: { name: 'EFR-539G-2AVUDR', barcode: null, retail_price: 7800 },
        bill_barcode: '4549526435492', quantity: 5, unit_price: 3276 },
    ] }, /ไม่ตรงกับบิล/));

  it('bill barcode differs from the matched product (wrong match)', () =>
    expectRefused({ header: hdr('1312365112'), lines: [
      { product_id: 1, bill_barcode: '4549526307027', quantity: 1, unit_price: 10 },
    ] }, /จับคู่ผิดรุ่น/));

  it('two new rows with the same barcode in one bill', () =>
    expectRefused({ header: hdr('1312365105'), lines: [
      { new_product: { name: 'A1', barcode: '9990000000002', retail_price: 100 }, quantity: 1, unit_price: 10 },
      { new_product: { name: 'A2', barcode: '9990000000002', retail_price: 100 }, quantity: 1, unit_price: 10 },
    ] }, /ซ้ำกับรายการอื่น/));

  it('same product on two lines', () =>
    expectRefused({ header: hdr('1312365101'), lines: [
      { product_id: 1, quantity: 1, unit_price: 10 }, { product_id: 1, quantity: 2, unit_price: 10 },
    ] }, /จับคู่ซ้ำ/));

  it('line with neither product_id nor new_product (server never guesses)', () =>
    expectRefused({ header: hdr('1312365113'), lines: [{ quantity: 1, unit_price: 10, product_name: 'GA-2100-1ADR' }] },
      /ต้องมี product_id หรือ new_product/));

  it('unknown product id', () =>
    expectRefused({ header: hdr('1312365107'), lines: [{ product_id: 999, quantity: 1, unit_price: 1 }] }, /ไม่พบสินค้า/));

  it('empty bill', () => expectRefused({ header: hdr('1312365106'), lines: [] }, /ไม่มีรายการ/));

  it('receive step fails after a new product was inserted → the product is rolled back', () =>
    expectRefused({ header: hdr('FAIL000000'), lines: [
      { new_product: { name: 'Z-NEW', barcode: '9990000000001', retail_price: 100 }, quantity: 1, unit_price: 10 },
    ] }, /boom/));

  it('anonymous caller', async () => {
    await db.exec('UPDATE test_ctx SET uid = NULL');
    await expectRefused({ header: hdr('1312365108'), lines: [{ product_id: 1, quantity: 1, unit_price: 1 }] }, /Unauthorized/);
  });
});
