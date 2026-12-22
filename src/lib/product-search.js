// Server-side product search for ProductsView (search-first / Tier B).
// POS uses searchPosProducts(); both share the forgiving name rule in name-search.js.

import { PRODUCT_LIST_SELECT } from './product-catalog-cache.js';
import { fetchByName } from './name-search.js';
import { searchOfflineCatalog } from './offline-catalog.js';

export const PRODUCT_SEARCH_LIMIT = 50;

const SEARCH_SELECT =
  `${PRODUCT_LIST_SELECT}, product_images(image_url, status, updated_at)`;

/** Strip join payload; pick first found image row for enrichProduct. */
export function normalizeSearchRow(row) {
  if (!row) return row;
  const imgs = row.product_images;
  let imageRow = null;
  if (Array.isArray(imgs)) {
    imageRow = imgs.find((i) => i?.status === 'found' && i?.image_url) || null;
  } else if (imgs?.status === 'found' && imgs?.image_url) {
    imageRow = imgs;
  }
  const { product_images: _pi, ...rest } = row;
  return { ...rest, _imageRow: imageRow };
}

/**
 * Search by barcode (exact) or product name (see name-search.js). Returns up to `limit` rows.
 * @returns {Promise<{ data: object[], error: Error | null }>}
 */
export async function searchProducts(sb, query, { limit = PRODUCT_SEARCH_LIMIT } = {}) {
  const q = (query || '').trim();
  if (!q) return { data: [], error: null };

  if (/^\d{8,}$/.test(q)) {
    const { data, error } = await sb
      .from('products')
      .select(SEARCH_SELECT)
      .eq('barcode', q)
      .limit(1);
    return { data: (data || []).map(normalizeSearchRow), error };
  }

  const { data, error } = await fetchByName(() => sb.from('products').select(SEARCH_SELECT), q, limit);
  return { data: data.map(normalizeSearchRow), error };
}

/**
 * POS lookup: an exact barcode wins, otherwise match by name.
 * @returns {Promise<{ barcodeHit: object|null, rows: object[], error: Error|null }>}
 */
export async function searchPosProducts(sb, query, { limit = 20 } = {}) {
  const q = (query || '').trim();
  const { data: hit, error: e1 } = await sb.from('products').select('*').eq('barcode', q).limit(1);
  if (e1) return { barcodeHit: null, rows: [], error: e1 };
  if (hit?.length) return { barcodeHit: hit[0], rows: [], error: null };
  const { data, error } = await fetchByName(
    () => sb.from('products').select('*, product_images(image_url,status,updated_at)'), q, limit,
  );
  return { barcodeHit: null, rows: data, error };
}

/** Camera scan: one barcode, falling back to the device copy when offline. */
export async function findPosBarcode(sb, code) {
  const { data, error } = await sb.from('products').select('*').eq('barcode', code).limit(1);
  if (!error) return data?.[0] || null;
  const local = await searchOfflineCatalog(code);
  if (!local) throw error;
  return local.barcodeHit;
}

/** True when chip / advanced filters need the full in-memory catalog. */
export function needsBrowseCatalog(filter) {
  if (!filter) return false;
  return (
    filter.brand !== 'all'
    || !!filter.series
    || !!filter.subType
    || !!filter.material
    || !!filter.color
    || filter.minPrice > 0
    || filter.maxPrice > 0
  );
}
