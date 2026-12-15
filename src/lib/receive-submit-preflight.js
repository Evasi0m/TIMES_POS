import {
  buildReceiveItems,
  findBillRowCostConflicts,
  findDuplicateProductRows,
  formatDuplicateProductError,
  formatBillRowCostConflictError,
  probeProductForSubmitRow,
} from './ai-receive.js';
import { isValidCmgInvoiceNo } from './cmg-bill-validate.js';

function rowLabel(row) {
  return row.model_code || row.product?.name || row.newProduct?.name || 'ไม่ทราบรุ่น';
}

const digits = (v) => String(v || '').replace(/\D/g, '');

/**
 * The barcode printed on the bill must equal the product a row is saved to
 * (same rule as commit_receive_bill on the server). A matched product with
 * no barcode on file is not checked. Returns a Thai error or null.
 */
export function findBillBarcodeMismatch(rows) {
  for (const r of rows || []) {
    const bill = digits(r.barcode);
    if (!bill) continue;
    if (r.status === 'new' && r.newProduct) {
      const typed = digits(r.newProduct.barcode);
      if (typed !== bill) {
        return `สินค้าใหม่ "${r.newProduct.name || rowLabel(r)}": บาร์โค้ด ${typed || '(ว่าง)'} ไม่ตรงกับบิล (${bill}) — แก้ให้ตรงก่อนบันทึก`;
      }
    } else if (r.product?.id != null) {
      const onFile = digits(r.product.barcode);
      if (onFile && onFile !== bill) {
        return `บิลพิมพ์บาร์โค้ด ${bill} แต่จับคู่กับ "${r.product.name}" (บาร์โค้ด ${onFile}) — จับคู่ผิดรุ่น แก้ก่อนบันทึก`;
      }
    }
  }
  return null;
}

/**
 * Validate a bill's rows can produce RPC items before product insert / RPC.
 * Returns a Thai error string, or null when OK.
 */
export function validateBillRowsForSubmit(bill, { dupInvoice } = {}) {
  const rows = bill?.rows || [];
  if (!rows.length) return 'ไม่มีรายการในบิลนี้';

  const inv = bill?.supplier_invoice_no?.trim();
  if (inv && !isValidCmgInvoiceNo(inv)) {
    return `เลขบิล ${inv} ไม่ใช่ 10 หลัก — ตรวจกับรูปบิลแล้วแก้เลขบิล`;
  }
  if (inv && dupInvoice) {
    const dateStr = dupInvoice.date
      ? new Date(dupInvoice.date).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })
      : '';
    return `เลขบิล ${inv} ถูกใช้แล้ว (รับเข้า #${dupInvoice.id}${dateStr ? ` · ${dateStr}` : ''}) — ไม่สามารถบันทึกซ้ำได้`;
  }

  const issues = [];
  for (const r of rows) {
    const label = rowLabel(r);
    if (r.status === 'auto' && !r.product?.id) {
      issues.push(`รายการ "${label}" จับคูไม่สมบูรณ์ — เลือกรุ่นใหม่`);
    } else if (r.status === 'new' && !String(r.newProduct?.name || '').trim()) {
      issues.push(`รายการ "${label}" ยังไม่ได้สร้างสินค้าใหม่`);
    } else if ((r.status === 'suggestions' || r.status === 'none')) {
      issues.push(`รายการ "${label}" ยังไม่ได้จับคูสินค้า`);
    }
  }
  if (issues.length) return issues.join('\n');

  const barcodeIssue = findBillBarcodeMismatch(rows);
  if (barcodeIssue) return barcodeIssue;

  const costConflicts = findBillRowCostConflicts(rows);
  if (costConflicts.length) {
    return formatBillRowCostConflictError(costConflicts);
  }

  const dupProducts = findDuplicateProductRows(rows);
  if (dupProducts.length) {
    return formatDuplicateProductError(dupProducts);
  }

  const lineVatApplies = bill.has_vat !== false;
  const probeRows = rows.map((r) => {
    const product = probeProductForSubmitRow(r);
    return product ? { ...r, product } : r;
  });

  try {
    const items = buildReceiveItems(probeRows, lineVatApplies);
    if (items.length === 0) {
      const detail = rows
        .map((r) => `${rowLabel(r)} [${r.status}${r.product?.id ? '' : ',ไม่มี product'}]`)
        .join('; ');
      return `ไม่มีรายการที่บันทึกได้ในบิลนี้ — ${detail}`;
    }
  } catch (e) {
    return e?.message || String(e);
  }

  return null;
}
