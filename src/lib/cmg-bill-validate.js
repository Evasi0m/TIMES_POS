// CMG bill arithmetic validation — deterministic checks after AI parse.
// Compares qty × unit_cost vs line_amount and optional footer totals.

import { roundMoney } from './money.js';

export const ROW_TOLERANCE = 0.02;
export const BILL_TOLERANCE = 0.05;
export const VAT_RATE = 0.07;
export const CMG_INVOICE_RE = /^\d{10}$/;

/** CMG supplier invoice numbers are 10-digit codes from เลขที่: field. */
export function isValidCmgInvoiceNo(invoiceNo) {
  return CMG_INVOICE_RE.test(String(invoiceNo || '').trim());
}

/** Strip CMG distributor prefixes from model description text. */
export function stripCmgModelPrefix(code) {
  return String(code || '')
    .trim()
    .replace(/^(?:(?:CE|CB|CN)\s+)+/i, '');
}

function near(a, b, tolerance) {
  return Math.abs(roundMoney(a) - roundMoney(b)) <= tolerance;
}

function positiveNumber(n) {
  const v = Number(n);
  return Number.isFinite(v) && v > 0;
}

/**
 * @param {object} parsed
 * @param {Array<{ model_code?, barcode?, quantity?, unit_cost?, line_amount?, needs_review? }>} parsed.items
 * @param {number} [parsed.bill_subtotal]
 * @param {number} [parsed.total_qty]
 * @param {number} [parsed.vat_amount]
 * @param {number} [parsed.grand_total]
 * @returns {{
 *   rows: Array<{ index: number, issues: string[], detail?: string }>,
 *   bill: { issues: string[], warnings: string[] },
 *   rowFlags: boolean[],
 * }}
 */
export function validateCmgBill(parsed) {
  const items = Array.isArray(parsed?.items) ? parsed.items : [];
  const rows = [];
  const rowFlags = items.map(() => false);
  const bill = { issues: [], warnings: [] };

  let sumLineAmount = 0;
  let sumQty = 0;
  let hasLineAmounts = false;

  items.forEach((it, index) => {
    const qty = Math.max(0, Math.round(Number(it?.quantity) || 0));
    const unitCost = Math.max(0, Number(it?.unit_cost) || 0);
    const lineAmount = Number(it?.line_amount) || 0;
    const issues = [];

    if (positiveNumber(lineAmount)) {
      hasLineAmounts = true;
      sumLineAmount = roundMoney(sumLineAmount + lineAmount);
    }
    if (qty > 0) sumQty += qty;

    if (positiveNumber(lineAmount) && qty > 0 && unitCost > 0) {
      const expected = roundMoney(qty * unitCost);
      if (!near(expected, lineAmount, ROW_TOLERANCE)) {
        issues.push('row_math_mismatch');
        rowFlags[index] = true;
        rows.push({
          index,
          issues,
          detail: `${qty} × ${unitCost} ≠ ${lineAmount} (expected ${expected})`,
        });
      }
    }
  });

  const billSubtotal = Number(parsed?.bill_subtotal) || 0;
  const totalQty = Number(parsed?.total_qty) || 0;
  const vatAmount = Number(parsed?.vat_amount) || 0;
  const grandTotal = Number(parsed?.grand_total) || 0;

  const inv = String(parsed?.supplier_invoice_no || '').trim();
  if (parsed?.is_cmg_bill && inv && !isValidCmgInvoiceNo(inv)) {
    bill.warnings.push('invoice_format_invalid');
  }

  if (hasLineAmounts && !positiveNumber(billSubtotal) && !positiveNumber(grandTotal)) {
    bill.warnings.push('footer_unverified');
  }

  if (hasLineAmounts && positiveNumber(billSubtotal)) {
    if (!near(sumLineAmount, billSubtotal, BILL_TOLERANCE)) {
      bill.warnings.push('sum_mismatch');
    }
  }

  if (sumQty > 0 && positiveNumber(totalQty)) {
    if (sumQty !== Math.round(totalQty)) {
      bill.warnings.push('qty_total_mismatch');
    }
  }

  if (positiveNumber(billSubtotal) && positiveNumber(vatAmount)) {
    const expectedVat = roundMoney(billSubtotal * VAT_RATE);
    if (!near(expectedVat, vatAmount, BILL_TOLERANCE)) {
      bill.warnings.push('vat_mismatch');
    }
  }

  if (positiveNumber(billSubtotal) && positiveNumber(grandTotal)) {
    const expectedGrand = positiveNumber(vatAmount)
      ? roundMoney(billSubtotal + vatAmount)
      : roundMoney(billSubtotal * (1 + VAT_RATE));
    if (!near(expectedGrand, grandTotal, BILL_TOLERANCE)) {
      bill.warnings.push('grand_total_mismatch');
    }
  }

  return { rows, bill, rowFlags };
}

/** Merge validation row flags into parsed items (used after AI parse). */
export function applyValidationToParsedBill(parsed) {
  const validation = validateCmgBill(parsed);
  const items = (parsed?.items || []).map((it, i) => ({
    ...it,
    needs_review: Boolean(it.needs_review) || validation.rowFlags[i],
  }));
  return { ...parsed, items, validation };
}

/**
 * Live row math check for review edits (qty/cost vs line_amount).
 * @returns {{ mismatch: boolean, detail: string | null }}
 */
export function validateRowMath(row) {
  const qty = Math.max(0, Math.round(Number(row?.quantity) || 0));
  const unitCost = Math.max(0, Number(row?.unit_cost) || 0);
  const lineAmount = Number(row?.line_amount) || 0;
  if (!(lineAmount > 0) || qty <= 0 || unitCost <= 0) {
    return { mismatch: false, detail: null };
  }
  const expected = roundMoney(qty * unitCost);
  if (near(expected, lineAmount, ROW_TOLERANCE)) {
    return { mismatch: false, detail: null };
  }
  return {
    mismatch: true,
    detail: `${qty} × ${unitCost} ≠ ${roundMoney(lineAmount)} (expected ${expected})`,
  };
}

/** Human-readable summary for parse activity log. */
export function formatValidationSummary(validation) {
  if (!validation) return null;
  const rowCount = validation.rows?.length || 0;
  const billCount = validation.bill?.warnings?.length || 0;
  if (rowCount === 0 && billCount === 0) return 'ตรวจเลขผ่าน';
  const parts = [];
  if (rowCount > 0) parts.push(`${rowCount} แถวเลขไม่ตรง`);
  if (billCount > 0) parts.push(`footer ${billCount} จุด`);
  return `ตรวจเลข — ${parts.join(', ')}`;
}

/**
 * Side-by-side footer check for the confirm UI: what the printed footer
 * says vs what the rows add up to. Only lines the footer actually printed
 * are returned.
 *
 * @returns {{ key: string, label: string, bill: number, rows: number, ok: boolean, money: boolean }[]}
 */
export function footerComparison(parsed) {
  const items = Array.isArray(parsed?.items) ? parsed.items : [];
  let sumLine = 0;
  let sumQty = 0;
  for (const it of items) {
    const la = Number(it?.line_amount) || 0;
    if (la > 0) sumLine = roundMoney(sumLine + la);
    const q = Math.max(0, Math.round(Number(it?.quantity) || 0));
    sumQty += q;
  }
  const subtotal = Number(parsed?.bill_subtotal) || 0;
  const totalQty = Number(parsed?.total_qty) || 0;
  const vatAmount = Number(parsed?.vat_amount) || 0;
  const grand = Number(parsed?.grand_total) || 0;
  const out = [];
  if (positiveNumber(totalQty)) {
    out.push({ key: 'qty', label: 'จำนวนชิ้นรวม', bill: Math.round(totalQty), rows: sumQty, ok: sumQty === Math.round(totalQty), money: false });
  }
  if (positiveNumber(subtotal)) {
    out.push({ key: 'subtotal', label: 'ยอดก่อน VAT', bill: subtotal, rows: sumLine, ok: near(sumLine, subtotal, BILL_TOLERANCE), money: true });
  }
  if (positiveNumber(subtotal) && positiveNumber(vatAmount)) {
    const expected = roundMoney(subtotal * VAT_RATE);
    out.push({ key: 'vat', label: 'VAT 7%', bill: vatAmount, rows: expected, ok: near(expected, vatAmount, BILL_TOLERANCE), money: true });
  }
  if (positiveNumber(subtotal) && positiveNumber(grand)) {
    const expected = positiveNumber(vatAmount)
      ? roundMoney(subtotal + vatAmount)
      : roundMoney(subtotal * (1 + VAT_RATE));
    out.push({ key: 'grand', label: 'ยอดสุทธิ', bill: grand, rows: expected, ok: near(expected, grand, BILL_TOLERANCE), money: true });
  }
  return out;
}
