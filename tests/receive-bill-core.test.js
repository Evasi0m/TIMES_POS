import { describe, it, expect } from 'vitest';
import {
  buildHeader,
  buildPreview,
  candidatePrefixes,
  canonicalBill,
  grossUnitCost,
  nameKey,
  normalizeBill,
  receiveTotals,
  resolveCommit,
  startOfTodayBangkok,
  tiktokSkuFitsProduct,
  tiktokSearchVariants,
} from '../supabase/functions/_shared/receive-bill-core.ts';

// Real bill 1312365270 (10.12.2026), shortened: line 8 is the free watch box.
const BILL = {
  supplier_invoice_no: '1312365270',
  bill_subtotal: 15119.06,
  total_qty: 1707,
  vat_amount: 1058.33,
  grand_total: 16177.39,
  items: [
    { model_code: 'CE EFV-160D-7AVDF', barcode: '4549526413094', quantity: 5, unit_cost: 1766.36, line_amount: 8831.8 },
    { model_code: 'CE CN EFR-526D-1AVUDF', barcode: '4971850912613', quantity: 1, unit_cost: 2158.88, line_amount: 2158.88 },
    { model_code: '9CE ACC CASIO ECO WATCH BOX', barcode: '2208850065806', quantity: 1700, unit_cost: 0, line_amount: 0 },
    { model_code: 'CE EFR-539G-2AVUDR', barcode: '4549526435492', quantity: 1, unit_cost: 4128.38, line_amount: 4128.38 },
  ],
};

const P = {
  efv: { id: 12188, name: 'EFV-160D-7AVDF', barcode: null },
  efr526: { id: 8492, name: 'EFR-526D-1AVUDF', barcode: '4971850912613' },
  ubb: { id: 11335, name: 'DW-5600UBB-1DR', barcode: '4549526367601' },
  efr539de: { id: 11000, name: 'EFR-539DE-2AVUDF', barcode: '4549526000002' },
};

function lookups({ products = Object.values(P), mappings = {}, candidates = {} } = {}) {
  const byBarcode = new Map();
  const byName = new Map();
  const byId = new Map();
  for (const p of products) {
    if (p.barcode) byBarcode.set(p.barcode, p);
    byName.set(nameKey(p.name), p);
    byId.set(p.id, p);
  }
  return {
    byBarcode, byName, byId,
    candidates: new Map(Object.entries(candidates).map(([k, v]) => [Number(k), v])),
    mappings: new Map(Object.entries(mappings).map(([k, v]) => [Number(k), v])),
  };
}

const map = (product_id, seller_sku) => ({
  product_id, tiktok_sku_id: `sku-${seller_sku}`, tiktok_product_id: 'p1', seller_sku, tiktok_product_name: 'x', warehouse_id: 'w1',
});

describe('normalizeBill', () => {
  it('strips CE / CN prefixes, drops the 0.00 watch box and takes it off the piece count', () => {
    const { bill, errors } = normalizeBill(BILL);
    expect(errors).toEqual([]);
    expect(bill.lines.map((l) => l.model_code)).toEqual(['EFV-160D-7AVDF', 'EFR-526D-1AVUDF', 'EFR-539G-2AVUDR']);
    expect(bill.lines.map((l) => l.index)).toEqual([0, 1, 3]);
    expect(bill.dropped).toEqual([{ index: 2, model_code: '9CE ACC CASIO ECO WATCH BOX', barcode: '2208850065806', quantity: 1700 }]);
    expect(bill.total_qty).toBe(7);
  });

  it('refuses a bad invoice number, row math errors, half-zero rows and repeated barcodes', () => {
    const bad = normalizeBill({
      ...BILL,
      supplier_invoice_no: '131236527',
      items: [
        { model_code: 'A-1', barcode: '1', quantity: 2, unit_cost: 10, line_amount: 25 },
        { model_code: 'B-1', barcode: '2', quantity: 1, unit_cost: 0, line_amount: 5 },
        { model_code: 'C-1', barcode: '3', quantity: 1.5, unit_cost: 1, line_amount: 1.5 },
        { model_code: 'D-1', barcode: '9', quantity: 1, unit_cost: 1, line_amount: 1 },
        { model_code: 'E-1', barcode: '9', quantity: 1, unit_cost: 1, line_amount: 1 },
      ],
    });
    expect(bad.bill).toBeUndefined();
    expect(bad.errors.join('\n')).toMatch(/10 หลัก/);
    expect(bad.errors.join('\n')).toMatch(/ไม่ตรงจำนวนเงิน/);
    expect(bad.errors.join('\n')).toMatch(/อีกช่องไม่ใช่/);
    expect(bad.errors.join('\n')).toMatch(/จำนวนเต็ม/);
    expect(bad.errors.join('\n')).toMatch(/อยู่ 2 แถว/);
  });

  it('a bill of only free lines is refused', () => {
    const r = normalizeBill({ ...BILL, items: [BILL.items[2]] });
    expect(r.errors.join()).toMatch(/ไม่มีรายการที่เข้าสต็อก/);
  });

  it('canonical text changes with any number on the bill', () => {
    const a = canonicalBill(normalizeBill(BILL).bill);
    const b = canonicalBill(normalizeBill({ ...BILL, items: [{ ...BILL.items[0], quantity: 4, line_amount: 7065.44 }, ...BILL.items.slice(1)] }).bill);
    expect(a).not.toBe(b);
  });
});

describe('buildPreview', () => {
  const { bill } = normalizeBill(BILL);

  it('matches by barcode, then by exact name when no other barcode is on file; unknown → unmatched', () => {
    const pv = buildPreview(bill, lookups({ mappings: { 12188: [map(12188, 'EFV-160D-7A')], 8492: [map(8492, 'EFR-526D-1A')] } }));
    const [efv, efr, newOne] = pv.lines;
    expect(efv).toMatchObject({ match: 'matched', matched_by: 'name', tiktok: { state: 'mapped' }, needs: [] });
    expect(efr).toMatchObject({ match: 'matched', matched_by: 'barcode', gross_unit_cost: 2310 });
    expect(newOne.match).toBe('unmatched');
    expect(newOne.needs[0]).toMatch(/ราคาป้าย/);
    expect(pv.status).toBe('needs_decisions');
    expect(pv.dropped).toHaveLength(1);
    expect(pv.footer_issues).toEqual([]);
  });

  it('same name but a different barcode on file is a conflict, never a match', () => {
    const lk = lookups({ products: [{ id: 1, name: 'EFV-160D-7AVDF', barcode: '1111111111111' }] });
    const pv = buildPreview(normalizeBill({ ...BILL, items: [{ ...BILL.items[0] }] , total_qty: 5, bill_subtotal: 8831.8, vat_amount: 618.23, grand_total: 9450.03 }).bill, lk);
    expect(pv.lines[0].match).toBe('conflict');
    expect(pv.lines[0].needs[0]).toMatch(/บาร์โค้ดในระบบ/);
  });

  it('flags a TikTok mapping that does not fit the model (DW-5600UBB → DW-5600BB-1)', () => {
    const one = normalizeBill({
      supplier_invoice_no: '1312365296', bill_subtotal: 7654.2, total_qty: 5, vat_amount: 535.79, grand_total: 8189.99,
      items: [{ model_code: 'CE DW-5600UBB-1DR', barcode: '4549526367601', quantity: 5, unit_cost: 1530.84, line_amount: 7654.2 }],
    }).bill;
    const pv = buildPreview(one, lookups({ mappings: { 11335: [map(11335, 'DW-5600BB-1')] } }));
    expect(pv.lines[0].tiktok.state).toBe('suspect');
    expect(pv.status).toBe('needs_decisions');
  });

  it('blocks a duplicate invoice and two lines on one product', () => {
    const pv = buildPreview(bill, lookups(), { duplicateOf: { id: 6150 } });
    expect(pv.status).toBe('blocked');
    expect(pv.blocking[0]).toMatch(/#6150/);
  });

  it('reports footer mismatches', () => {
    const pv = buildPreview({ ...bill, bill_subtotal: 15000 }, lookups());
    expect(pv.footer_issues.join()).toMatch(/ผลรวมแถว/);
  });
});

describe('resolveCommit', () => {
  const { bill } = normalizeBill(BILL);
  const lk = lookups({ mappings: { 12188: [map(12188, 'EFV-160D-7A')], 8492: [map(8492, 'EFR-526D-1A')] } });
  const pv = buildPreview(bill, lk);

  it('refuses while a new product has no decision', () => {
    const r = resolveCommit(pv, [], lk);
    expect(r.errors.join()).toMatch(/แถว 4/);
    expect(r.lines).toBeUndefined();
  });

  it('builds commit lines with the bill barcode on the new product and gross costs', () => {
    const r = resolveCommit(pv, [{ line: 3, new_product: { retail_price: 7800 }, tiktok_skip: true }], lk);
    expect(r.errors).toEqual([]);
    expect(r.lines).toEqual([
      expect.objectContaining({ product_id: 12188, quantity: 5, unit_price: 1890.01, bill_barcode: '4549526413094', mapping: null }),
      expect.objectContaining({ product_id: 8492, unit_price: 2310 }),
      expect.objectContaining({
        new_product: { name: 'EFR-539G-2AVUDR', barcode: '4549526435492', retail_price: 7800 },
        unit_price: 4417.37,
      }),
    ]);
    expect(r.mirror.map((m) => m.skip)).toEqual([false, false, true]);
    expect(r.mirror[0].mapping.seller_sku).toBe('EFV-160D-7A');
  });

  it('new product rules: retail price required, bill barcode only, no name clash, not on a matched line', () => {
    const e = (d) => resolveCommit(pv, [d], lk).errors.join('\n');
    expect(e({ line: 3, new_product: {}, tiktok_skip: true })).toMatch(/retail_price/);
    expect(e({ line: 3, new_product: { retail_price: 7800, barcode: '4549526435493' }, tiktok_skip: true })).toMatch(/ต้องเป็น 4549526435492/);
    expect(e({ line: 3, new_product: { retail_price: 7800, name: 'efv-160d-7avdf' }, tiktok_skip: true })).toMatch(/มีสินค้าชื่อ/);
    expect(e({ line: 1, new_product: { retail_price: 1 } })).toMatch(/ห้ามสร้างใหม่/);
    expect(e({ line: 3, new_product: { retail_price: 7800 } })).toMatch(/tiktok_skip/);
  });

  it('cannot move a barcode-matched line to another product, or pick a product whose barcode differs', () => {
    const r1 = resolveCommit(pv, [{ line: 1, product_id: 12188 }, { line: 3, new_product: { retail_price: 1 }, tiktok_skip: true }], lk);
    expect(r1.errors.join()).toMatch(/เปลี่ยนเป็นสินค้าอื่นไม่ได้/);
    const r2 = resolveCommit(pv, [{ line: 3, product_id: 11000, tiktok_skip: true }], lk);
    expect(r2.errors.join()).toMatch(/จับคู่ผิดรุ่น/);
  });

  it('rejects decisions for dropped or unknown lines, and duplicates', () => {
    const r = resolveCommit(pv, [{ line: 2, tiktok_skip: true }, { line: 3, new_product: { retail_price: 1 }, tiktok_skip: true }, { line: 3, tiktok_skip: true }], lk);
    expect(r.errors.join('\n')).toMatch(/ของแถม/);
    expect(r.errors.join('\n')).toMatch(/decision ซ้ำ/);
  });

  it('suspect TikTok mapping needs an explicit confirm, a new SKU, or a skip', () => {
    const one = normalizeBill({
      supplier_invoice_no: '1312365296', bill_subtotal: 7654.2, total_qty: 5, vat_amount: 535.79, grand_total: 8189.99,
      items: [{ model_code: 'CE DW-5600UBB-1DR', barcode: '4549526367601', quantity: 5, unit_cost: 1530.84, line_amount: 7654.2 }],
    }).bill;
    const lk2 = lookups({ mappings: { 11335: [map(11335, 'DW-5600BB-1')] } });
    const pv2 = buildPreview(one, lk2);
    expect(resolveCommit(pv2, [], lk2).errors.join()).toMatch(/tiktok_confirm_existing/);
    const ok = resolveCommit(pv2, [{ line: 0, tiktok_confirm_existing: true }], lk2);
    expect(ok.errors).toEqual([]);
    expect(ok.mirror[0].mapping.seller_sku).toBe('DW-5600BB-1');
  });

  it('footer mismatch must be confirmed', () => {
    const pv3 = buildPreview({ ...bill, bill_subtotal: 15000 }, lk);
    const d = [{ line: 3, new_product: { retail_price: 7800 }, tiktok_skip: true }];
    expect(resolveCommit(pv3, d, lk).errors.join()).toMatch(/footer_confirmed/);
    expect(resolveCommit(pv3, d, lk, { footerConfirmed: true }).errors).toEqual([]);
  });

  it('blocked previews never resolve', () => {
    const pvB = buildPreview(bill, lk, { duplicateOf: { id: 1 } });
    expect(resolveCommit(pvB, [{ line: 3, new_product: { retail_price: 1 }, tiktok_skip: true }], lk).errors.join()).toMatch(/ห้ามบันทึกซ้ำ/);
  });
});

describe('helpers', () => {
  it('tiktokSkuFitsProduct', () => {
    expect(tiktokSkuFitsProduct('GA-2100CM-8ADR', 'GA-2100CM-8A')).toBe(true);
    expect(tiktokSkuFitsProduct('DW-5600MNC-7A8DRDR', 'DW-5600MNC-7A8')).toBe(true);
    expect(tiktokSkuFitsProduct('EFV-C110DC-1ADF', 'EFV-C110DC')).toBe(true);
    expect(tiktokSkuFitsProduct('DW-5600UBB-1DR', 'DW-5600BB-1')).toBe(false);
    expect(tiktokSkuFitsProduct('GA-100-1A1', null)).toBe(false);
  });

  it('tiktokSearchVariants drops distributor suffixes', () => {
    expect(tiktokSearchVariants('GA-2100-1A1DR')).toEqual(['GA-2100-1A1DR', 'GA-2100-1A1', 'GA-2100']);
    const efv = tiktokSearchVariants('EFV-550D-1AVUDF');
    expect(efv[0]).toBe('EFV-550D-1AVUDF');
    expect(efv).toContain('EFV-550D-1A');
    expect(efv).toContain('EFV-550D');
    expect(efv.length).toBeLessThanOrEqual(10);
    expect(tiktokSearchVariants('GBD-200-2DR')).toContain('GBD-200-2');
  });

  it('candidatePrefixes', () => {
    expect(candidatePrefixes('EFR-539G-2AVUDR')).toEqual(['EFR-539G', 'EFR-539']);
    expect(candidatePrefixes('DW-5900MTM-8DR')).toEqual(['DW-5900MTM', 'DW-5900']);
  });

  it('money matches the app (gross per unit, VAT inside the total)', () => {
    expect(grossUnitCost(3061.68)).toBe(3276);
    expect(grossUnitCost(1884.11)).toBe(2016);
    expect(receiveTotals([{ unit_price: 2016, quantity: 5 }])).toEqual({ total: 10080, vat: 659.44 });
  });

  it('header + Bangkok day', () => {
    expect(startOfTodayBangkok(new Date('2026-12-15T18:30:00Z'))).toBe('2026-12-16T00:00:00+07:00');
    const h = buildHeader('1312365270', [{ unit_price: 2016, quantity: 5 }], { receiveDate: 'd', supplier: { id: 3, business_name: 'CMG Co', tax_id: '010' }, client: 'claude' });
    expect(h).toMatchObject({ created_via: 'mcp', supplier_id: 3, total_value: 10080, vat_amount: 659.44, notes: 'MCP · claude · 1 รายการ' });
  });
});
