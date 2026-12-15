// Client side of `commit_receive_bill` (migration 096): one RPC saves a
// supplier bill — new products + receive order + stock + TikTok mappings —
// in a single transaction. This file holds the pure parts (payload build,
// result → TikTok mirror lines) so they are unit-testable, plus a thin RPC
// call. Used by รับเข้า ×10 (BulkReceiveView); the MCP server will send the
// same payload shape.

import { grossUnitCost } from './ai-receive.js';
import { buildSyncLine, mappingRowFromTiktokSku, tiktokSkuImageUrl } from './tiktok-mirror-helpers.js';

/** Product id placeholder for a mapping on a product the RPC has yet to create. */
const PENDING_PRODUCT = 0;

/**
 * TikTok mapping to send for a review row, or null (skipped / not matched).
 * Same merge as upsertTiktokInventoryMapping: the picked catalog SKU first,
 * then the stored mapping on top, image from either.
 */
export function rowMappingPayload(row) {
  if (!row || row.tiktok_skip) return null;
  if (!row.tiktok_sku && !row.tiktok_mapping) return null;
  const pid = row.product?.id ?? PENDING_PRODUCT;
  const fromSku = row.tiktok_sku ? mappingRowFromTiktokSku(row.tiktok_sku, pid) : null;
  const m = { ...(fromSku || {}), ...(row.tiktok_mapping || {}) };
  if (!m.tiktok_sku_id) return null;
  const image =
    tiktokSkuImageUrl(row.tiktok_sku) || tiktokSkuImageUrl(row.tiktok_mapping) || tiktokSkuImageUrl(fromSku);
  return {
    tiktok_sku_id: String(m.tiktok_sku_id),
    tiktok_product_id: m.tiktok_product_id ? String(m.tiktok_product_id) : null,
    seller_sku: m.seller_sku || null,
    tiktok_product_name: m.tiktok_product_name || null,
    warehouse_id: m.warehouse_id ? String(m.warehouse_id) : null,
    image_url: image || null,
  };
}

/**
 * Build `p_bill` for commit_receive_bill from review rows.
 *
 * Rows must already be resolved: status 'new' with `newProduct`, or a
 * matched `product`. Anything else throws (the preflight check blocks such
 * bills before we get here). unit_price is the GROSS per-unit cost, same
 * math as buildReceiveItems.
 *
 * @param {{ rows: object[], has_vat?: boolean }} bill
 * @param {object} header create_stock_movement_with_items-style header
 */
export function buildCommitBillPayload(bill, header) {
  const hasVat = bill?.has_vat !== false;
  const lines = (bill?.rows || []).map((r, i) => {
    const qty = Math.max(0, Math.round(Number(r.quantity) || 0));
    const cost = Math.max(0, Number(r.unit_cost) || 0);
    const label = r.product?.name || r.newProduct?.name || r.model_code || `แถว ${i + 1}`;
    if (qty <= 0 || cost <= 0) {
      throw new Error(`รายการ "${label}" มี ทุน/จำนวน เป็น 0 — กรอกให้ครบก่อนบันทึก`);
    }
    const billBarcode = String(r.barcode || '').replace(/\D/g, '');
    const line = {
      bill_barcode: billBarcode || null,
      quantity: qty,
      unit_price: grossUnitCost(cost, hasVat),
      unit: 'เรือน',
      mapping: rowMappingPayload(r),
    };
    if (r.status === 'new' && r.newProduct) {
      const name = String(r.newProduct.name || '').trim();
      if (!name) throw new Error(`รายการ "${label}" ยังไม่ได้สร้างสินค้าใหม่`);
      line.new_product = {
        name,
        barcode: String(r.newProduct.barcode || '').trim() || null,
        retail_price: Number(r.newProduct.retail_price) || 0,
      };
    } else if (r.product?.id != null) {
      line.product_id = r.product.id;
      line.product_name = r.product.name;
    } else {
      throw new Error(`รายการ "${label}" ยังไม่ได้จับคู่สินค้า`);
    }
    return line;
  });
  if (!lines.length) throw new Error('ไม่มีรายการในบิลนี้');
  return { header, lines };
}

/**
 * Attach the saved product (id, name, stock after) from the RPC result to
 * each review row, in order. New-product rows get the product just created.
 */
export function resolveRowsFromCommit(rows, result) {
  const byIndex = new Map((result?.lines || []).map((l) => [l.index, l]));
  return (rows || []).map((r, i) => {
    const l = byIndex.get(i);
    if (!l) return r;
    return {
      ...r,
      product: { ...(r.product || {}), id: l.product_id, name: l.product_name, current_stock: l.stock_after },
      commitMapping: l.mapping,
      commitMappingError: l.mapping_error || null,
    };
  });
}

/** TikTok mirror payload (tiktok-inventory-update) for a committed bill. */
export function buildMirrorLinesFromCommit(receiveOrderId, resolvedRows) {
  return (resolvedRows || [])
    .filter((r) => r.product?.id != null)
    .map((r) => buildSyncLine({
      receiveOrderId,
      productId: r.product.id,
      posStockAfter: Number(r.product.current_stock) || 0,
      mapping: r.tiktok_mapping,
      tiktokSku: r.tiktok_sku,
      skipped: r.tiktok_skip,
    }));
}

/** Rows whose mapping was saved without an image (catalog image sync candidates). */
export function productIdsNeedingImageSync(resolvedRows) {
  return (resolvedRows || [])
    .filter((r) => r.commitMapping === 'saved' && !rowMappingPayload(r)?.image_url)
    .map((r) => r.product.id);
}

/** Call the RPC. Throws the Supabase error on failure (nothing was saved). */
export async function commitReceiveBill(sb, payload) {
  const { data, error } = await sb.rpc('commit_receive_bill', { p_bill: payload });
  if (error) throw error;
  return data;
}
