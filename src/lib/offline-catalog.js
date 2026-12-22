// Device copy of the product list so POS can still find products when the
// network is down. Name, barcode, price and stock only: cost never goes to disk.

import { fetchAllFromTable } from './sb-paginate.js';
import { PRODUCT_CATALOG_SELECT } from './product-catalog-cache.js';
import { rankByName } from './name-search.js';

const DB_NAME = 'times-pos-catalog';
const STORE = 'kv';
const KEY = 'products';
export const OFFLINE_CATALOG_MAX_AGE_MS = 3 * 60 * 60 * 1000;

let _snapshot = null;   // { savedAt, products }
let _refreshing = null;

function withStore(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const d = open.result;
      const tx = d.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => { d.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { d.close(); reject(tx.error); };
    };
  });
}

async function getSnapshot() {
  if (_snapshot) return _snapshot;
  try {
    const saved = await withStore('readonly', (s) => s.get(KEY));
    if (!_snapshot && Array.isArray(saved?.products)) _snapshot = saved;
  } catch { /* no IndexedDB: online search still works */ }
  return _snapshot;
}

async function setSnapshot(next) {
  _snapshot = next;
  try { await withStore('readwrite', (s) => s.put(next, KEY)); } catch { /* memory copy remains */ }
}

/** Download the list again when the device copy is missing or old. Never throws. */
export async function refreshOfflineCatalog(sb, { maxAgeMs = OFFLINE_CATALOG_MAX_AGE_MS } = {}) {
  if (_refreshing) return _refreshing;
  _refreshing = (async () => {
    const cur = await getSnapshot();
    if (cur && Date.now() - cur.savedAt < maxAgeMs) return;
    const { data, error } = await fetchAllFromTable(sb, 'products', {
      select: PRODUCT_CATALOG_SELECT, orderColumn: 'id', ascending: true,
    });
    // A failed page returns a partial list: keep the older complete copy.
    if (error || !data?.length) return;
    await setSnapshot({ savedAt: Date.now(), products: data });
  })().catch(() => {}).finally(() => { _refreshing = null; });
  return _refreshing;
}

/** @returns {Promise<{ barcodeHit: object|null, rows: object[] } | null>} null = no device copy */
export async function searchOfflineCatalog(query, limit = 20) {
  const snap = await getSnapshot();
  if (!snap) return null;
  const q = String(query || '').trim();
  const barcodeHit = snap.products.find((p) => p.barcode && p.barcode === q) || null;
  return { barcodeHit, rows: barcodeHit ? [] : rankByName(snap.products, q, limit) };
}

/** Take sold units off the device copy so the next offline bill sees them gone. */
export async function deductOfflineStock(items) {
  const snap = await getSnapshot();
  if (!snap) return;
  const sold = new Map();
  for (const it of items || []) {
    sold.set(it.product_id, (sold.get(it.product_id) || 0) + (Number(it.quantity) || 0));
  }
  await setSnapshot({
    ...snap,
    products: snap.products.map((p) => (sold.has(p.id)
      ? { ...p, current_stock: Math.max(0, (Number(p.current_stock) || 0) - sold.get(p.id)) }
      : p)),
  });
}

/** @internal Test-only */
export function _setOfflineCatalogForTests(products) {
  _snapshot = products ? { savedAt: Date.now(), products } : null;
}
