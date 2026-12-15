// Pure rules for receiving a CMG supplier bill through the MCP server
// (times-pos-mcp). No I/O here: the edge function does the lookups and the
// RPC call; this file decides what each bill line is, what must be asked,
// and what is sent to commit_receive_bill. Unit-tested in
// tests/receive-bill-core.test.js.
//
// The rules are the shop's, and they are strict on purpose — one wrong step
// and stock drifts:
//   1. Free lines printed at 0.00 (CASIO ECO WATCH BOX, gifts) are not stock:
//      dropped and reported, never saved.
//   2. A line is "matched" only by the bill barcode, or by its exact model
//      name when that product has no other barcode on file. Anything else is
//      unsure and needs an explicit decision (existing product id, or a new
//      product) — the server never picks from candidates.
//   3. A new product needs a retail price (ราคาป้าย) the user gave; its
//      barcode is the bill's.
//   4. TikTok: a stored mapping is used only when its seller SKU looks like
//      the product's model; otherwise (or with no mapping) the line needs a
//      TikTok SKU or an explicit skip.
//   5. The commit must carry the preview_id of exactly this bill, and the
//      user's confirmation.

import {
  isValidCmgInvoiceNo,
  roundMoney,
  stripCmgModelPrefix,
  validateCmgBill,
  ROW_TOLERANCE,
  VAT_RATE,
} from './cmg-bill-validate.ts';

// ─── Types ──────────────────────────────────────────────────────────────

export interface BillItemInput {
  model_code?: unknown;
  barcode?: unknown;
  quantity?: unknown;
  unit_cost?: unknown;
  line_amount?: unknown;
}

export interface BillInput {
  supplier_invoice_no?: unknown;
  bill_subtotal?: unknown;
  total_qty?: unknown;
  vat_amount?: unknown;
  grand_total?: unknown;
  items?: unknown;
}

export interface BillLine {
  index: number;           // position in the bill as sent (dropped lines keep their index)
  model_code: string;
  barcode: string | null;  // digits only
  quantity: number;
  unit_cost: number;       // pre-VAT, as printed
  line_amount: number;
}

export interface NormalizedBill {
  supplier_invoice_no: string;
  bill_subtotal: number;
  total_qty: number;       // footer pieces, minus dropped free lines
  vat_amount: number;
  grand_total: number;
  lines: BillLine[];
  dropped: { index: number; model_code: string; barcode: string | null; quantity: number }[];
}

export interface ProductRef {
  id: number;
  name: string;
  barcode: string | null;
  retail_price?: number | null;
  current_stock?: number | null;
}

export interface MappingRef {
  product_id: number;
  tiktok_sku_id: string;
  tiktok_product_id: string | null;
  seller_sku: string | null;
  tiktok_product_name: string | null;
  warehouse_id: string | null;
}

export interface TiktokSkuChoice {
  tiktok_sku_id: string;
  tiktok_product_id?: string | null;
  seller_sku?: string | null;
  tiktok_product_name?: string | null;
  product_name?: string | null;
  warehouse_id?: string | null;
  image_url?: string | null;
}

export interface Lookups {
  byBarcode: Map<string, ProductRef>;
  byName: Map<string, ProductRef>;          // key: nameKey(name)
  byId: Map<number, ProductRef>;
  candidates: Map<number, ProductRef[]>;    // by line index
  mappings: Map<number, MappingRef[]>;      // by product id
}

export interface LineDecision {
  line: number;
  product_id?: number;
  new_product?: { name?: string; barcode?: string | null; retail_price?: number };
  tiktok_sku?: TiktokSkuChoice;
  tiktok_skip?: boolean;
  tiktok_confirm_existing?: boolean;
}

// ─── Small helpers ──────────────────────────────────────────────────────

export const digits = (v: unknown): string => String(v ?? '').replace(/\D/g, '');
export const nameKey = (v: unknown): string => String(v ?? '').trim().toUpperCase();
const alnum = (v: unknown): string => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Gross (VAT-inclusive) unit cost stored on the receive line. */
export function grossUnitCost(unitCost: number): number {
  return roundMoney(unitCost * (1 + VAT_RATE));
}

/** Header totals, same split as the app: grand total gross, VAT inside it. */
export function receiveTotals(lines: { unit_price: number; quantity: number }[]) {
  const total = roundMoney(lines.reduce((s, l) => s + l.unit_price * l.quantity, 0));
  const exVat = roundMoney(total / (1 + VAT_RATE));
  return { total, vat: roundMoney(total - exVat) };
}

/**
 * True when a TikTok seller SKU plausibly belongs to the product: the
 * product's model (letters/digits only) starts with the SKU, e.g.
 * GA-2100CM-8ADR ⟵ GA-2100CM-8A. DW-5600UBB-1DR ⟵ DW-5600BB-1 is NOT.
 */
export function tiktokSkuFitsProduct(productName: string, sellerSku: string | null | undefined): boolean {
  const sku = alnum(sellerSku);
  if (sku.length < 4) return false;
  return alnum(productName).startsWith(sku);
}

// Distributor suffixes CMG/POS codes carry but TikTok seller SKUs drop
// (GA-2100-1A1DR → GA-2100-1A1). Same list as src/lib/fuzzy-match.js.
const SKU_SUFFIXES = [
  'DR', 'VDF', 'UDF', 'ER', 'EF', 'JF', 'GF', 'A', 'JR',
  'AVDF', 'AUDF', 'VUDF', 'BVUDF', 'VCF', 'DF', 'UD', 'SDF', 'CR', 'PR', 'VDR', 'AER',
];

/**
 * TikTok catalog search terms for a model code: the code, the code without a
 * distributor suffix, and the series (first two parts). Mirrors
 * posSkuSearchVariants in src/lib/tiktok-receive-match.js.
 */
export function tiktokSearchVariants(modelCode: string, max = 10): string[] {
  const code = String(modelCode || '').trim().toUpperCase();
  const out: string[] = [];
  const add = (q: string) => { if (q.length >= 2 && !out.includes(q)) out.push(q); };
  if (!code) return out;
  add(code);
  const parts = code.split('-').filter(Boolean);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (SKU_SUFFIXES.includes(last)) add(parts.slice(0, -1).join('-'));
    for (const suf of [...SKU_SUFFIXES].sort((a, b) => b.length - a.length)) {
      if (last.length > suf.length && last.endsWith(suf)) add([...parts.slice(0, -1), last.slice(0, -suf.length)].join('-'));
    }
    add(parts.slice(0, 2).join('-'));
  }
  return out.slice(0, max);
}

/** Prefixes to search near-miss products for an unmatched model code. */
export function candidatePrefixes(modelCode: string): string[] {
  const code = String(modelCode || '').trim().toUpperCase();
  const out: string[] = [];
  const parts = code.split('-');
  if (parts.length >= 3) out.push(parts.slice(0, -1).join('-'));            // EFR-539G
  if (parts.length >= 2) {
    const series = parts[1].match(/^[A-Z]*\d+/);                             // 539 of 539G
    if (series) out.push(`${parts[0]}-${series[0]}`);                        // EFR-539
  }
  return [...new Set(out.filter((p) => p.length >= 4))];
}

// ─── 1. Normalize the bill ──────────────────────────────────────────────

/**
 * Validate the bill as sent and split off free lines. Returns errors for
 * anything that cannot be a CMG bill line (the AI must re-read the bill).
 */
export function normalizeBill(raw: BillInput): { bill?: NormalizedBill; errors: string[] } {
  const errors: string[] = [];
  const inv = String(raw?.supplier_invoice_no ?? '').trim();
  if (!isValidCmgInvoiceNo(inv)) errors.push(`เลขบิล "${inv || '—'}" ต้องเป็นตัวเลข 10 หลัก (ช่อง เลขที่ มุมขวาบน)`);
  const items = Array.isArray(raw?.items) ? (raw.items as BillItemInput[]) : null;
  if (!items || items.length === 0) errors.push('ไม่มีรายการสินค้า (items ว่าง)');

  const lines: BillLine[] = [];
  const dropped: NormalizedBill['dropped'] = [];
  (items || []).forEach((it, index) => {
    const model = stripCmgModelPrefix(String(it?.model_code ?? ''));
    const barcode = digits(it?.barcode) || null;
    const qtyRaw = Number(it?.quantity);
    const unit = Number(it?.unit_cost);
    const amount = Number(it?.line_amount);
    const label = `แถว ${index + 1}${model ? ` (${model})` : ''}`;
    if (!model) { errors.push(`${label}: ไม่มีรหัสรุ่น`); return; }
    if (!Number.isFinite(qtyRaw) || !Number.isInteger(qtyRaw) || qtyRaw <= 0) {
      errors.push(`${label}: จำนวนต้องเป็นจำนวนเต็มมากกว่า 0`); return;
    }
    if (!Number.isFinite(unit) || !Number.isFinite(amount) || unit < 0 || amount < 0) {
      errors.push(`${label}: ราคาไม่ถูกต้อง`); return;
    }
    if (unit === 0 && amount === 0) {
      dropped.push({ index, model_code: model, barcode, quantity: qtyRaw });
      return;
    }
    if (unit <= 0 || amount <= 0) {
      errors.push(`${label}: ราคาต่อหน่วยหรือจำนวนเงินเป็น 0 แต่อีกช่องไม่ใช่ — อ่านบิลใหม่`); return;
    }
    if (Math.abs(roundMoney(qtyRaw * unit) - roundMoney(amount)) > ROW_TOLERANCE) {
      errors.push(`${label}: ${qtyRaw} × ${unit} = ${roundMoney(qtyRaw * unit)} ไม่ตรงจำนวนเงิน ${amount} — อ่านบิลใหม่`);
      return;
    }
    lines.push({ index, model_code: model, barcode, quantity: qtyRaw, unit_cost: roundMoney(unit), line_amount: roundMoney(amount) });
  });

  const seenBc = new Map<string, number>();
  for (const l of lines) {
    if (!l.barcode) continue;
    if (seenBc.has(l.barcode)) errors.push(`บาร์โค้ด ${l.barcode} อยู่ 2 แถว (แถว ${seenBc.get(l.barcode)! + 1} และ ${l.index + 1}) — บิล CMG ไม่มีรุ่นซ้ำ อ่านบิลใหม่`);
    else seenBc.set(l.barcode, l.index);
  }
  if (items && items.length && lines.length === 0 && errors.length === 0) errors.push('ไม่มีรายการที่เข้าสต็อก (ทุกแถวราคา 0)');
  if (errors.length) return { errors };

  const droppedQty = dropped.reduce((s, d) => s + d.quantity, 0);
  const footerQty = Math.round(Number(raw?.total_qty) || 0);
  return {
    errors,
    bill: {
      supplier_invoice_no: inv,
      bill_subtotal: roundMoney(Number(raw?.bill_subtotal) || 0),
      total_qty: footerQty > 0 ? Math.max(0, footerQty - droppedQty) : 0,
      vat_amount: roundMoney(Number(raw?.vat_amount) || 0),
      grand_total: roundMoney(Number(raw?.grand_total) || 0),
      lines,
      dropped,
    },
  };
}

/** Footer checks (sum, piece count, VAT, grand total) → Thai messages. */
export function footerIssues(bill: NormalizedBill): string[] {
  const v = validateCmgBill({
    is_cmg_bill: true,
    supplier_invoice_no: bill.supplier_invoice_no,
    bill_subtotal: bill.bill_subtotal,
    total_qty: bill.total_qty,
    vat_amount: bill.vat_amount,
    grand_total: bill.grand_total,
    items: bill.lines.map((l) => ({
      model_code: l.model_code, quantity: l.quantity, unit_cost: l.unit_cost, line_amount: l.line_amount, needs_review: false,
    })),
  });
  const sum = roundMoney(bill.lines.reduce((s, l) => s + l.line_amount, 0));
  const pcs = bill.lines.reduce((s, l) => s + l.quantity, 0);
  const text: Record<string, string> = {
    footer_unverified: 'ไม่มียอดท้ายบิล — ใส่ bill_subtotal / grand_total จากบิล',
    sum_mismatch: `ผลรวมแถว ${sum} ไม่ตรงราคารวม ${bill.bill_subtotal} — อาจอ่านแถวผิดหรือข้ามแถว`,
    qty_total_mismatch: `จำนวนชิ้นรวมแถว ${pcs} ไม่ตรงท้ายบิล ${bill.total_qty} (หักของแถมแล้ว)`,
    vat_mismatch: `VAT ${bill.vat_amount} ไม่ตรง 7% ของ ${bill.bill_subtotal}`,
    grand_total_mismatch: `ยอดสุทธิ ${bill.grand_total} ไม่ตรง ราคารวม + VAT`,
  };
  return v.bill.warnings.filter((w) => w !== 'invoice_format_invalid').map((w) => text[w] || w);
}

/** Stable text of a normalized bill: preview_id = sha256 of this. */
export function canonicalBill(bill: NormalizedBill): string {
  return JSON.stringify({
    inv: bill.supplier_invoice_no,
    f: [bill.bill_subtotal, bill.total_qty, bill.vat_amount, bill.grand_total],
    l: bill.lines.map((l) => [l.index, l.model_code, l.barcode, l.quantity, l.unit_cost, l.line_amount]),
    d: bill.dropped.map((d) => [d.index, d.model_code, d.barcode, d.quantity]),
  });
}

// ─── 2. Classify lines ──────────────────────────────────────────────────

export type MatchState = 'matched' | 'conflict' | 'unmatched';

export interface LinePreview {
  line: number;
  model_code: string;
  barcode: string | null;
  quantity: number;
  unit_cost: number;
  gross_unit_cost: number;
  match: MatchState;
  matched_by?: 'barcode' | 'name';
  product?: ProductRef;
  candidates?: ProductRef[];
  tiktok: {
    state: 'mapped' | 'suspect' | 'unmapped' | 'n/a';
    mapping?: MappingRef;
  };
  needs: string[];          // what the user must decide for this line
}

export function classifyLine(l: BillLine, lk: Lookups): LinePreview {
  const base: LinePreview = {
    line: l.index,
    model_code: l.model_code,
    barcode: l.barcode,
    quantity: l.quantity,
    unit_cost: l.unit_cost,
    gross_unit_cost: grossUnitCost(l.unit_cost),
    match: 'unmatched',
    tiktok: { state: 'n/a' },
    needs: [],
  };

  const byBc = l.barcode ? lk.byBarcode.get(l.barcode) : undefined;
  const byName = lk.byName.get(nameKey(l.model_code));
  if (byBc) {
    base.match = 'matched';
    base.matched_by = 'barcode';
    base.product = byBc;
  } else if (byName) {
    const onFile = digits(byName.barcode);
    if (l.barcode && onFile && onFile !== l.barcode) {
      base.match = 'conflict';
      base.product = byName;
      base.needs.push(
        `ชื่อตรงกับ "${byName.name}" แต่บาร์โค้ดในระบบ ${onFile} ≠ บิล ${l.barcode} — ถามผู้ใช้ว่าเป็นสินค้าตัวไหน (product_id) หรือสร้างใหม่`,
      );
    } else {
      base.match = 'matched';
      base.matched_by = 'name';
      base.product = byName;
    }
  } else {
    base.candidates = lk.candidates.get(l.index) || [];
    base.needs.push(
      base.candidates.length
        ? 'ไม่พบรุ่นนี้ — ถามผู้ใช้: เป็นสินค้าตัวไหนใน candidates (product_id) หรือสินค้าใหม่ (ต้องได้ราคาป้ายจากผู้ใช้)'
        : 'ไม่พบรุ่นนี้ในระบบ — ถ้าเป็นสินค้าใหม่ ต้องถามราคาป้ายจากผู้ใช้ก่อน',
    );
  }

  if (base.match === 'matched' && base.product) {
    base.tiktok = tiktokStateFor(base.product, lk);
    if (base.tiktok.state === 'suspect') {
      base.needs.push(
        `TikTok mapping เดิมคือ "${base.tiktok.mapping?.seller_sku}" ไม่ตรงรุ่น "${base.product.name}" — ถามผู้ใช้ว่าใช้คู่นี้ต่อ (tiktok_confirm_existing) เลือก SKU ใหม่ หรือข้าม`,
      );
    } else if (base.tiktok.state === 'unmapped') {
      base.needs.push('ยังไม่จับคู่ TikTok — ค้นด้วย search_tiktok_skus แล้วเลือก tiktok_sku หรือ tiktok_skip');
    }
  }
  return base;
}

function tiktokStateFor(product: ProductRef, lk: Lookups): LinePreview['tiktok'] {
  const maps = lk.mappings.get(product.id) || [];
  if (!maps.length) return { state: 'unmapped' };
  const fit = maps.find((m) => tiktokSkuFitsProduct(product.name, m.seller_sku));
  if (fit) return { state: 'mapped', mapping: fit };
  return { state: 'suspect', mapping: maps[0] };
}

export interface BillPreview {
  supplier_invoice_no: string;
  status: 'ready' | 'needs_decisions' | 'blocked';
  blocking: string[];
  footer_issues: string[];
  dropped: NormalizedBill['dropped'];
  lines: LinePreview[];
  totals: { pieces: number; subtotal_pre_vat: number; total_with_vat: number };
}

export function buildPreview(
  bill: NormalizedBill,
  lk: Lookups,
  { duplicateOf }: { duplicateOf?: { id: number; date?: string } | null } = {},
): BillPreview {
  const lines = bill.lines.map((l) => classifyLine(l, lk));
  const blocking: string[] = [];
  if (duplicateOf) blocking.push(`เลขบิล ${bill.supplier_invoice_no} ถูกบันทึกแล้ว (รับเข้า #${duplicateOf.id}) — ห้ามบันทึกซ้ำ`);
  const seen = new Map<number, number>();
  for (const p of lines) {
    if (p.match !== 'matched' || !p.product) continue;
    if (seen.has(p.product.id)) blocking.push(`แถว ${seen.get(p.product.id)! + 1} และ ${p.line + 1} ตรงกับ "${p.product.name}" ตัวเดียวกัน — อ่านบิลใหม่`);
    else seen.set(p.product.id, p.line);
  }
  const footer = footerIssues(bill);
  const gross = lines.map((p) => ({ unit_price: p.gross_unit_cost, quantity: p.quantity }));
  const status = blocking.length ? 'blocked' : (footer.length || lines.some((p) => p.needs.length)) ? 'needs_decisions' : 'ready';
  return {
    supplier_invoice_no: bill.supplier_invoice_no,
    status,
    blocking,
    footer_issues: footer,
    dropped: bill.dropped,
    lines,
    totals: {
      pieces: bill.lines.reduce((s, l) => s + l.quantity, 0),
      subtotal_pre_vat: roundMoney(bill.lines.reduce((s, l) => s + l.line_amount, 0)),
      total_with_vat: receiveTotals(gross).total,
    },
  };
}

// ─── 3. Resolve decisions → commit payload ──────────────────────────────

export interface CommitLine {
  product_id?: number;
  new_product?: { name: string; barcode: string | null; retail_price: number };
  bill_barcode: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  unit: string;
  mapping: (TiktokSkuChoice & { image_url?: string | null }) | null;
}

export interface MirrorPlan {
  line: number;
  skip: boolean;
  mapping: MappingRef | TiktokSkuChoice | null;
}

/**
 * Apply the user's decisions to a preview. Returns errors (Thai, one per
 * problem) or the commit lines + TikTok mirror plan. Footer issues must be
 * acknowledged with `footer_confirmed`.
 */
export function resolveCommit(
  preview: BillPreview,
  decisions: LineDecision[],
  lk: Lookups,
  { footerConfirmed = false }: { footerConfirmed?: boolean } = {},
): { errors: string[]; lines?: CommitLine[]; mirror?: MirrorPlan[] } {
  const errors: string[] = [...preview.blocking];
  if (preview.footer_issues.length && !footerConfirmed) {
    errors.push(`ยอดท้ายบิลไม่ตรง (${preview.footer_issues.join(' / ')}) — ให้ผู้ใช้ตรวจกับบิลจริง แล้วส่ง footer_confirmed: true`);
  }
  const byLine = new Map<number, LineDecision>();
  for (const d of decisions || []) {
    if (!Number.isInteger(d?.line)) { errors.push('decision ต้องมี line (เลขแถวจาก preview)'); continue; }
    if (byLine.has(d.line)) errors.push(`แถว ${d.line + 1}: มี decision ซ้ำ`);
    byLine.set(d.line, d);
  }
  const known = new Set(preview.lines.map((p) => p.line));
  for (const l of byLine.keys()) if (!known.has(l)) errors.push(`แถว ${l + 1}: ไม่มีในบิล (หรือเป็นของแถมที่ถูกตัด)`);

  const out: CommitLine[] = [];
  const mirror: MirrorPlan[] = [];
  const usedProducts = new Map<number, number>();

  for (const p of preview.lines) {
    const d = byLine.get(p.line);
    const label = `แถว ${p.line + 1} (${p.model_code})`;
    let product: ProductRef | undefined;
    let newProduct: CommitLine['new_product'] | undefined;

    if (d?.product_id != null && d?.new_product) {
      errors.push(`${label}: เลือกได้อย่างเดียว product_id หรือ new_product`); continue;
    }
    if (d?.product_id != null) {
      if (p.match === 'matched' && p.matched_by === 'barcode' && p.product?.id !== d.product_id) {
        errors.push(`${label}: บาร์โค้ดบนบิลตรงกับ "${p.product?.name}" แล้ว เปลี่ยนเป็นสินค้าอื่นไม่ได้`); continue;
      }
      product = lk.byId.get(Number(d.product_id));
      if (!product) { errors.push(`${label}: ไม่พบสินค้า id ${d.product_id}`); continue; }
      const onFile = digits(product.barcode);
      if (p.barcode && onFile && onFile !== p.barcode) {
        errors.push(`${label}: บิลบาร์โค้ด ${p.barcode} แต่ "${product.name}" มีบาร์โค้ด ${onFile} — จับคู่ผิดรุ่น`); continue;
      }
    } else if (d?.new_product) {
      if (p.match === 'matched') {
        errors.push(`${label}: ตรงกับสินค้า "${p.product?.name}" ที่มีอยู่แล้ว ห้ามสร้างใหม่`); continue;
      }
      const name = String(d.new_product.name ?? p.model_code).trim() || p.model_code;
      const retail = Number(d.new_product.retail_price);
      const barcode = d.new_product.barcode == null ? p.barcode : (digits(d.new_product.barcode) || null);
      if (!(retail > 0)) { errors.push(`${label}: สินค้าใหม่ต้องมี retail_price (ราคาป้าย) ที่ผู้ใช้บอก`); continue; }
      if (p.barcode && barcode !== p.barcode) { errors.push(`${label}: บาร์โค้ดสินค้าใหม่ต้องเป็น ${p.barcode} ตามบิล`); continue; }
      if (lk.byName.has(nameKey(name))) { errors.push(`${label}: มีสินค้าชื่อ "${name}" แล้ว — ใช้ product_id แทน`); continue; }
      newProduct = { name, barcode, retail_price: roundMoney(retail) };
    } else if (p.match === 'matched') {
      product = p.product;
    } else {
      errors.push(`${label}: ${p.needs[0] || 'ต้องตัดสินใจ'}`); continue;
    }

    if (product) {
      if (usedProducts.has(product.id)) {
        errors.push(`${label}: "${product.name}" ถูกใช้แล้วที่แถว ${usedProducts.get(product.id)! + 1} — บิลหนึ่งใบไม่มีรุ่นซ้ำ`); continue;
      }
      usedProducts.set(product.id, p.line);
    }

    // TikTok
    let mapping: CommitLine['mapping'] = null;
    let plan: MirrorPlan;
    if (d?.tiktok_skip) {
      plan = { line: p.line, skip: true, mapping: null };
    } else if (d?.tiktok_sku) {
      if (!String(d.tiktok_sku.tiktok_sku_id || '').trim()) { errors.push(`${label}: tiktok_sku ต้องมี tiktok_sku_id`); continue; }
      mapping = { ...d.tiktok_sku, tiktok_product_name: d.tiktok_sku.tiktok_product_name ?? d.tiktok_sku.product_name ?? null };
      plan = { line: p.line, skip: false, mapping };
    } else if (product) {
      const t = tiktokStateFor(product, lk);
      if (t.state === 'mapped') {
        plan = { line: p.line, skip: false, mapping: t.mapping! };
      } else if (t.state === 'suspect' && d?.tiktok_confirm_existing) {
        plan = { line: p.line, skip: false, mapping: t.mapping! };
      } else if (t.state === 'suspect') {
        errors.push(`${label}: TikTok "${t.mapping?.seller_sku}" ไม่ตรงรุ่น — ต้องยืนยัน (tiktok_confirm_existing), เลือก tiktok_sku ใหม่ หรือ tiktok_skip`); continue;
      } else {
        errors.push(`${label}: ยังไม่จับคู่ TikTok — ส่ง tiktok_sku หรือ tiktok_skip`); continue;
      }
    } else {
      errors.push(`${label}: สินค้าใหม่ — ส่ง tiktok_sku (ถ้ามี listing) หรือ tiktok_skip`); continue;
    }

    out.push({
      ...(product ? { product_id: product.id } : { new_product: newProduct }),
      bill_barcode: p.barcode,
      product_name: product ? product.name : newProduct!.name,
      quantity: p.quantity,
      unit_price: p.gross_unit_cost,
      unit: 'เรือน',
      mapping,
    });
    mirror.push(plan);
  }

  if (errors.length) return { errors };
  return { errors, lines: out, mirror };
}

/** Header for commit_receive_bill. receiveDate: ISO start of day (Bangkok). */
export function buildHeader(
  invoiceNo: string,
  lines: CommitLine[],
  opts: { receiveDate: string; supplier?: { id: number; business_name?: string | null; tax_id?: string | null } | null; client?: string },
) {
  const { total, vat } = receiveTotals(lines);
  return {
    receive_date: opts.receiveDate,
    total_value: total,
    vat_rate: 7,
    vat_amount: vat,
    supplier_id: opts.supplier?.id ?? null,
    supplier_name: opts.supplier?.business_name || 'CMG',
    supplier_tax_id: opts.supplier?.tax_id || null,
    created_via: 'mcp',
    supplier_invoice_no: invoiceNo,
    notes: `MCP${opts.client ? ` · ${opts.client}` : ''} · ${lines.length} รายการ`,
  };
}

/** Start of today in Asia/Bangkok as ISO (receive_date convention of the app). */
export function startOfTodayBangkok(now: Date = new Date()): string {
  const bkk = new Date(now.getTime() + 7 * 3600_000);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, '0');
  const d = String(bkk.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}T00:00:00+07:00`;
}
