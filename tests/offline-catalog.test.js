import { afterEach, describe, it, expect } from 'vitest';
import {
  _setOfflineCatalogForTests, deductOfflineStock, refreshOfflineCatalog, searchOfflineCatalog,
} from '../src/lib/offline-catalog.js';

const P = [
  { id: 1, name: 'CASIO AE-1200WHL-5A', barcode: '4549526000000', current_stock: 3 },
  { id: 2, name: 'CASIO F-91W', barcode: null, current_stock: 1 },
];
afterEach(() => _setOfflineCatalogForTests(null));

describe('offline catalog', () => {
  it('returns null without a device copy', async () => {
    expect(await searchOfflineCatalog('ae')).toBeNull();
  });
  it('finds by barcode and by loose name', async () => {
    _setOfflineCatalogForTests(P);
    expect((await searchOfflineCatalog('4549526000000')).barcodeHit.id).toBe(1);
    expect((await searchOfflineCatalog('ae1200')).rows.map((r) => r.id)).toEqual([1]);
  });
  it('deducts sold units, never below zero', async () => {
    _setOfflineCatalogForTests(P);
    await deductOfflineStock([{ product_id: 1, quantity: 2 }, { product_id: 2, quantity: 5 }]);
    expect((await searchOfflineCatalog('casio')).rows.map((r) => [r.id, r.current_stock])).toEqual([[1, 1], [2, 0]]);
  });
  it('keeps the old copy when the download fails', async () => {
    _setOfflineCatalogForTests(P);
    const q = { select: () => q, order: () => q, range: async () => ({ data: null, error: new Error('x') }) };
    await refreshOfflineCatalog({ from: () => q }, { maxAgeMs: -1 });
    expect((await searchOfflineCatalog('casio')).rows).toHaveLength(2);
  });
});
