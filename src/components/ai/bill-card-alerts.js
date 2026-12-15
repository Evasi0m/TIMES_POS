// Priority-ordered bill-level alerts for BulkReceiveView BillCard (mobile summary).

import {
  needsManualReview,
  hasRowMathMismatch,
  liveFooterWarnings,
  isFooterConfirmed,
} from './bill-review-shared.js';
import {
  findBillRowCostConflicts,
  findDuplicateProductRows,
  formatDuplicateProductError,
  formatBillRowCostConflictError,
} from '../../lib/ai-receive.js';
import { isValidCmgInvoiceNo } from '../../lib/cmg-bill-validate.js';
import { findBillBarcodeMismatch } from '../../lib/receive-submit-preflight.js';

function isTikTokLineReady(row) {
  if (!row || row.tiktok_skip) return true;
  return !!(row.tiktok_sku || row.tiktok_mapping);
}

const SEVERITY = { error: 0, warn: 1, info: 2 };

export const BILL_STATUS_LABELS = {
  ready: 'พร้อมบันทึก',
  needs_review: 'ตรวจอีกครั้ง',
  unresolved: 'ต้องจับคู่',
  incomplete: 'กรอกตัวเลข',
  tiktok_unresolved: 'จับ TikTok',
  empty: 'อ่านไม่ได้',
  saving: 'กำลังบันทึก',
  saved: 'บันทึกแล้ว',
  failed: 'บันทึกไม่สำเร็จ'
};

/** Stable CSS chip classes (not dynamic Tailwind). */
export const BILL_STATUS_CHIP_CLS = {
  ready: 'brv-status-chip--ready',
  needs_review: 'brv-status-chip--warn',
  unresolved: 'brv-status-chip--warn',
  incomplete: 'brv-status-chip--warn',
  tiktok_unresolved: 'brv-status-chip--warn',
  empty: 'brv-status-chip--error',
  saving: 'brv-status-chip--saving',
  saved: 'brv-status-chip--ready',
  failed: 'brv-status-chip--error',
};

/**
 * @returns {{ key: string, severity: 'error'|'warn'|'info', message: string, onClick?: () => void, saveError?: string }[]}
 */
export function collectBillAlerts(bill, {
  dup = null,
  tiktokMirrorEnabled = false,
  onZoom,
} = {}) {
  if (!bill) return [];

  const alerts = [];
  const isJson = bill.importSource === 'json';
  const isNonCmg = !bill.is_cmg_bill;
  const isEmpty = bill.rows.length === 0;
  const unresolved = bill.rows.filter((r) => r.status === 'suggestions' || r.status === 'none').length;
  const incompleteRows = (!isNonCmg && !isEmpty && unresolved === 0)
    ? bill.rows.filter((r) =>
      !(Number(r.unit_cost) > 0) ||
      !(Number(r.quantity) > 0) ||
      (r.status === 'auto' && !r.product?.id) ||
      (r.status === 'new' && !String(r.newProduct?.name || '').trim())
    ).length
    : 0;
  const reviewRows = (!isNonCmg && !isEmpty)
    ? bill.rows.filter((r) => needsManualReview(r)).length
    : 0;
  const billWarnings = liveFooterWarnings(bill);
  const footerOk = isFooterConfirmed(bill, billWarnings);
  const footerMathWarnings = billWarnings.filter((w) =>
    !['footer_unverified', 'qty_total_mismatch', 'invoice_format_invalid'].includes(w),
  );
  const validationBillWarnings = footerMathWarnings.length;
  const validationRowIssues = bill.rows.filter((r) => hasRowMathMismatch(r)).length;

  const invNo = bill.supplier_invoice_no?.trim();
  if (!isNonCmg && invNo && !isValidCmgInvoiceNo(invNo)) {
    alerts.push({
      key: 'invoice-format',
      severity: 'error',
      message: `เลขบิล "${invNo}" ไม่ใช่ 10 หลัก — ตรวจกับรูปแล้วแก้เลขบิล`,
    });
  }
  if (!isNonCmg && !isEmpty && billWarnings.includes('footer_unverified') && !footerOk) {
    alerts.push({
      key: 'footer-unverified',
      severity: 'warn',
      message: 'ยอดท้ายบิลอ่านไม่ได้ — ตรวจแถวกับรูปแล้วกดยืนยันยอดบิล',
      onClick: !isJson && bill.previewUrl && onZoom ? () => onZoom(bill.previewUrl) : undefined,
    });
  }
  if (!isNonCmg && !isEmpty && billWarnings.includes('qty_total_mismatch') && !footerOk) {
    alerts.push({
      key: 'qty-total',
      severity: 'warn',
      message: 'จำนวนชิ้นรวมไม่ตรง footer — อาจข้ามแถว ตรวจกับรูป',
      onClick: !isJson && bill.previewUrl && onZoom ? () => onZoom(bill.previewUrl) : undefined,
    });
  }
  if (Array.isArray(bill.droppedLines) && bill.droppedLines.length) {
    alerts.push({
      key: 'dropped-non-stock',
      severity: 'info',
      message: `ตัดรายการราคา 0 ออก (ไม่เข้าสต็อก): ${bill.droppedLines
        .map((d) => `${d.model_code || '?'} ×${d.quantity}`)
        .join(', ')}`,
    });
  }
  if (dup) {
    alerts.push({
      key: 'dup',
      severity: 'error',
      message: `เลขบิลนี้ถูกใช้แล้ว (#${dup.id}${dup.date ? ` · ${new Date(dup.date).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })}` : ''}) — ไม่สามารถบันทึกซ้ำได้`,
    });
  }
  const costConflicts = findBillRowCostConflicts(bill.rows);
  if (costConflicts.length) {
    alerts.push({
      key: 'dup-product-cost',
      severity: 'error',
      message: formatBillRowCostConflictError(costConflicts),
    });
  }
  const barcodeMismatch = findBillBarcodeMismatch(bill.rows);
  if (barcodeMismatch) {
    alerts.push({ key: 'barcode-mismatch', severity: 'error', message: barcodeMismatch });
  }
  const dupProducts = findDuplicateProductRows(bill.rows);
  if (dupProducts.length && !costConflicts.length) {
    alerts.push({
      key: 'dup-product',
      severity: 'error',
      message: formatDuplicateProductError(dupProducts),
    });
  }
  if (isNonCmg) {
    alerts.push({
      key: 'non-cmg',
      severity: 'error',
      message: isJson
        ? 'ข้อมูลไม่ใช่บิล CMG — บิลนี้จะถูกข้ามตอนบันทึก'
        : 'AI บอกว่ารูปนี้ไม่ใช่บิล CMG — บิลนี้จะถูกข้ามตอนบันทึก',
    });
  }
  if (!isNonCmg && isEmpty) {
    alerts.push({
      key: 'empty',
      severity: 'warn',
      message: isJson
        ? 'อ่านรายการไม่ได้ — ลบบิลนี้แล้วนำเข้า JSON ใหม่'
        : 'อ่านรายการไม่ได้ — ลบบิลนี้แล้วถ่ายใหม่',
    });
  }
  if (bill.parse_warning === 'empty_slot' || (bill.parseState === 'failed' && isEmpty && bill.parseError)) {
    alerts.push({
      key: 'parse-empty',
      severity: 'error',
      message: bill.parseError || (isJson
        ? 'นำเข้าบิลนี้ไม่สำเร็จ — ลองเลือกไฟล์ JSON ใหม่'
        : 'AI ไม่ได้คืนข้อมูลบิลนี้ — ลองถ่ายใหม่'),
    });
  }
  if (!isNonCmg && !isEmpty && unresolved > 0) {
    alerts.push({
      key: 'unresolved',
      severity: 'warn',
      message: `เหลือ ${unresolved} รายการที่ต้องจับคู่`,
    });
  }
  if (incompleteRows > 0) {
    alerts.push({
      key: 'incomplete',
      severity: 'warn',
      message: isJson
        ? `เหลือ ${incompleteRows} รายการที่ทุน/จำนวน ไม่ครบ — กรอกให้ครบก่อนบันทึก`
        : `เหลือ ${incompleteRows} รายการที่ AI อ่าน ทุน/จำนวน ไม่ออก — กรอกให้ครบก่อนบันทึก`,
    });
  }
  if (tiktokMirrorEnabled && !isNonCmg && !isEmpty && unresolved === 0 && incompleteRows === 0) {
    const tiktokLeft = bill.rows.filter((r) => {
      const hasPos = r.product || (r.status === 'new' && r.newProduct);
      return hasPos && !r.tiktok_skip && !isTikTokLineReady(r);
    }).length;
    if (tiktokLeft > 0) {
      alerts.push({
        key: 'tiktok',
        severity: 'warn',
        message: `เหลือ ${tiktokLeft} รายการที่ต้องจับคู่ TikTok`,
      });
    }
  }
  if (validationBillWarnings > 0 && !footerOk) {
    alerts.push({
      key: 'bill-math',
      severity: 'warn',
      message: isJson
        ? `ผลรวมบิลไม่ตรง footer (${validationBillWarnings} จุด) — ตรวจเลขใน JSON แล้วกดยืนยันยอดบิล`
        : `ผลรวมบิลไม่ตรง footer (${validationBillWarnings} จุด) — แตะดูรูปเทียบแล้วกดยืนยันยอดบิล`,
      onClick: !isJson && bill.previewUrl && onZoom ? () => onZoom(bill.previewUrl) : undefined,
    });
  }
  if (validationRowIssues > 0) {
    alerts.push({
      key: 'row-math',
      severity: 'warn',
      message: isJson
        ? `${validationRowIssues} แถวเลขไม่ตรงบิล — ตรวจเลขใน JSON / แถวด้านล่าง`
        : `${validationRowIssues} แถวเลขไม่ตรงบิล — แตะดูรูปเทียบ`,
      onClick: !isJson && bill.previewUrl && onZoom ? () => onZoom(bill.previewUrl) : undefined,
    });
  }
  if (reviewRows > 0) {
    alerts.push({
      key: 'ai-review',
      severity: 'warn',
      message: isJson
        ? `${reviewRows} รายการต้องตรวจอีกครั้ง — ดูแถวด้านล่าง`
        : `AI ไม่มั่นใจ ${reviewRows} รายการ — แตะดูรูปเทียบให้ชัวร์`,
      onClick: !isJson && bill.previewUrl && onZoom ? () => onZoom(bill.previewUrl) : undefined,
    });
  }
  if (bill.saveState === 'failed' && bill.saveError) {
    alerts.push({
      key: 'save-failed',
      severity: 'error',
      message: 'บันทึกไม่สำเร็จ',
      saveError: bill.saveError,
    });
  }

  alerts.sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity]);
  return alerts;
}
