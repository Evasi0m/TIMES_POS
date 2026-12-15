import { describe, it, expect } from 'vitest';
import {
  buildCommitBillPayload,
  buildMirrorLinesFromCommit,
  productIdsNeedingImageSync,
  resolveRowsFromCommit,
  rowMappingPayload,
} from '../src/lib/receive-commit.js';
import { dropNonStockLines, materializeJsonBill } from '../src/lib/bill-materialize.js';
import { findBillBarcodeMismatch, validateBillRowsForSubmit } from '../src/lib/receive-submit-preflight.js';

const matched = (over = {}) => ({
  uid: 'm1',
  status: 'auto',
  model_code: 'GA-2100-1ADR',
  barcode: '4549526241697',
  product: { id: 1, name: 'GA-2100-1ADR', barcode: '4549526241697' },
  quantity: 5,
  unit_cost: 1884.11,
  tiktok_skip: false,
  tiktok_sku: null,
  tiktok_mapping: { tiktok_sku_id: 'SKU-A', seller_sku: 'GA-2100-1A', tiktok_product_id: 'P1' },
  ...over,
});

const fresh = (over = {}) => ({
  uid: 'n1',
  status: 'new',
  model_code: 'DW-5900MTM-8DR',
  barcode: '4549526415326',
  product: null,
  newProduct: { name: 'DW-5900MTM-8DR', barcode: '4549526415326', retail_price: 5200 },
  quantity: 5,
  unit_cost: 2041.12,
  tiktok_skip: true,
  tiktok_sku: null,
  tiktok_mapping: null,
  ...over,
});

describe('buildCommitBillPayload', () => {
  it('sends product_id for matched rows and new_product for new rows, gross unit price', () => {
    const p = buildCommitBillPayload({ rows: [matched(), fresh()], has_vat: true }, { supplier_invoice_no: '1' });
    expect(p.header).toEqual({ supplier_invoice_no: '1' });
    expect(p.lines[0]).toMatchObject({
      product_id: 1, quantity: 5, unit_price: 2016, bill_barcode: '4549526241697',
      mapping: { tiktok_sku_id: 'SKU-A', seller_sku: 'GA-2100-1A', tiktok_product_id: 'P1' },
    });
    expect(p.lines[0].new_product).toBeUndefined();
    expect(p.lines[1]).toMatchObject({
      quantity: 5, unit_price: 2184, mapping: null,
      new_product: { name: 'DW-5900MTM-8DR', barcode: '4549526415326', retail_price: 5200 },
    });
    expect(p.lines[1].product_id).toBeUndefined();
  });

  it('keeps the pre-VAT cost when the bill has no VAT', () => {
    const p = buildCommitBillPayload({ rows: [matched()], has_vat: false }, {});
    expect(p.lines[0].unit_price).toBe(1884.11);
  });

  it('refuses unresolved rows, zero qty/cost and empty bills (server never guesses)', () => {
    expect(() => buildCommitBillPayload({ rows: [matched({ status: 'suggestions', product: null })] }, {})).toThrow(/ยังไม่ได้จับคู่/);
    expect(() => buildCommitBillPayload({ rows: [matched({ quantity: 0 })] }, {})).toThrow(/เป็น 0/);
    expect(() => buildCommitBillPayload({ rows: [matched({ unit_cost: 0 })] }, {})).toThrow(/เป็น 0/);
    expect(() => buildCommitBillPayload({ rows: [fresh({ newProduct: { name: ' ' } })] }, {})).toThrow(/ยังไม่ได้สร้างสินค้าใหม่/);
    expect(() => buildCommitBillPayload({ rows: [] }, {})).toThrow(/ไม่มีรายการ/);
  });
});

describe('rowMappingPayload', () => {
  it('is null when skipped or unmatched', () => {
    expect(rowMappingPayload(matched({ tiktok_skip: true }))).toBeNull();
    expect(rowMappingPayload(matched({ tiktok_mapping: null }))).toBeNull();
  });

  it('builds from a picked catalog SKU on a product not created yet, with its image', () => {
    const m = rowMappingPayload(fresh({
      tiktok_skip: false,
      tiktok_sku: { tiktok_sku_id: 'S9', tiktok_product_id: 'P9', seller_sku: 'DW-5900MTM-8', product_name: 'G-Shock', warehouse_id: 'W1', image_url: 'https://img/x.jpg' },
    }));
    expect(m).toEqual({
      tiktok_sku_id: 'S9', tiktok_product_id: 'P9', seller_sku: 'DW-5900MTM-8',
      tiktok_product_name: 'G-Shock', warehouse_id: 'W1', image_url: 'https://img/x.jpg',
    });
  });
});

describe('commit result → rows / mirror', () => {
  const result = {
    receive_order: { id: 6200 },
    lines: [
      { index: 0, product_id: 1, product_name: 'GA-2100-1ADR', created: false, stock_after: 13, mapping: 'saved', mapping_error: null },
      { index: 1, product_id: 77, product_name: 'DW-5900MTM-8DR', created: true, stock_after: 5, mapping: 'none', mapping_error: null },
    ],
  };

  it('attaches saved product ids and stock to each row in order', () => {
    const rows = resolveRowsFromCommit([matched(), fresh()], result);
    expect(rows[0].product).toMatchObject({ id: 1, current_stock: 13 });
    expect(rows[1].product).toMatchObject({ id: 77, name: 'DW-5900MTM-8DR', current_stock: 5 });
    expect(rows[0].commitMapping).toBe('saved');
  });

  it('mirror lines use the stock returned by the RPC; skipped rows stay skipped', () => {
    const lines = buildMirrorLinesFromCommit(6200, resolveRowsFromCommit([matched(), fresh()], result));
    expect(lines[0]).toMatchObject({ receive_order_id: 6200, product_id: 1, pos_stock_after: 13, tiktok_sku_id: 'SKU-A', skip: false });
    expect(lines[1]).toMatchObject({ product_id: 77, pos_stock_after: 5, skip: true });
  });

  it('asks for a catalog image only for saved mappings without one', () => {
    const rows = resolveRowsFromCommit([matched(), fresh()], result);
    expect(productIdsNeedingImageSync(rows)).toEqual([1]);
  });
});

describe('dropNonStockLines (watch box / gifts at 0.00)', () => {
  const bill = {
    is_cmg_bill: true,
    supplier_invoice_no: '1312365270',
    bill_subtotal: 4317.76,
    total_qty: 1702,
    vat_amount: 302.24,
    grand_total: 4620,
    items: [
      { model_code: 'EFR-526D-2AVUDF', barcode: '4549526371219', quantity: 2, unit_cost: 2158.88, line_amount: 4317.76, needs_review: false },
      { model_code: '9CE ACC CASIO ECO WATCH BOX', barcode: '2208850065806', quantity: 1700, unit_cost: 0, line_amount: 0, needs_review: false },
    ],
  };

  it('removes lines whose unit price AND amount are 0 and takes their qty off the footer count', () => {
    const { parsed, dropped } = dropNonStockLines(bill);
    expect(parsed.items.map((i) => i.model_code)).toEqual(['EFR-526D-2AVUDF']);
    expect(parsed.total_qty).toBe(2);
    expect(dropped).toEqual([{ model_code: '9CE ACC CASIO ECO WATCH BOX', barcode: '2208850065806', quantity: 1700 }]);
  });

  it('keeps any priced line, whatever its name', () => {
    const { parsed, dropped } = dropNonStockLines({
      ...bill, items: [{ ...bill.items[1], unit_cost: 10, line_amount: 17000 }],
    });
    expect(parsed.items).toHaveLength(1);
    expect(dropped).toEqual([]);
  });

  it('materialized JSON bill never shows the box as a row and reports it', () => {
    const m = materializeJsonBill(bill, [{ id: 1, name: 'EFR-526D-2AVUDF', barcode: '4549526371219' }]);
    expect(m.rows.map((r) => r.model_code)).toEqual(['EFR-526D-2AVUDF']);
    expect(m.total_qty).toBe(2);
    expect(m.droppedLines).toHaveLength(1);
    expect(m.validation.bill.warnings).not.toContain('qty_total_mismatch');
  });
});

describe('findBillBarcodeMismatch', () => {
  it('passes when the bill barcode matches, or the product has none on file', () => {
    expect(findBillBarcodeMismatch([matched()])).toBeNull();
    expect(findBillBarcodeMismatch([matched({ product: { id: 3, name: 'GMC-2500D-1ADR', barcode: null } })])).toBeNull();
    expect(findBillBarcodeMismatch([fresh()])).toBeNull();
  });

  it('flags a matched product with a different barcode (wrong match)', () => {
    const err = findBillBarcodeMismatch([matched({ product: { id: 2, name: 'GM-2100-1ADR', barcode: '4549526307027' } })]);
    expect(err).toMatch(/จับคู่ผิดรุ่น/);
  });

  it('flags a new product whose barcode was mistyped or left blank', () => {
    expect(findBillBarcodeMismatch([fresh({ newProduct: { name: 'X', barcode: '4549526415327', retail_price: 1 } })])).toMatch(/ไม่ตรงกับบิล/);
    expect(findBillBarcodeMismatch([fresh({ newProduct: { name: 'X', barcode: '', retail_price: 1 } })])).toMatch(/\(ว่าง\)/);
  });

  it('blocks submit through the preflight check', () => {
    const bill = { supplier_invoice_no: '1312365296', rows: [matched({ product: { id: 2, name: 'GM-2100-1ADR', barcode: '4549526307027' } })] };
    expect(validateBillRowsForSubmit(bill)).toMatch(/จับคู่ผิดรุ่น/);
  });
});
