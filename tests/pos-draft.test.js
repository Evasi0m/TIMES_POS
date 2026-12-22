import { beforeEach, describe, it, expect, vi } from 'vitest';
import {
  clearPosDraft, loadPosDraft, POS_DRAFT_MAX_AGE_MS, refreshCartLines, savePosDraft,
} from '../src/lib/pos-draft.js';

const draft = { cart: [{ product_id: 1, product_name: 'A', quantity: 2, unit_price: 100 }], netPrice: null };

beforeEach(() => {
  const m = new Map();
  vi.stubGlobal('sessionStorage', {
    getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k),
  });
});

describe('POS draft', () => {
  it('returns the same bill to the same user', () => {
    savePosDraft('u1', draft, 1000);
    expect(loadPosDraft('u1', 2000)).toEqual(draft);
  });
  it('never shows a bill to another user', () => {
    savePosDraft('u1', draft, 1000);
    expect(loadPosDraft('u2', 2000)).toBeNull();
    expect(loadPosDraft('u1', 2000)).toBeNull();
  });
  it('expires, and is cleared by an empty cart or clearPosDraft', () => {
    savePosDraft('u1', draft, 1000);
    expect(loadPosDraft('u1', 1001 + POS_DRAFT_MAX_AGE_MS)).toBeNull();
    savePosDraft('u1', draft, 1000); savePosDraft('u1', { cart: [] }, 1000);
    expect(loadPosDraft('u1', 1000)).toBeNull();
    savePosDraft('u1', draft, 1000); clearPosDraft();
    expect(loadPosDraft('u1', 1000)).toBeNull();
  });
});

describe('refreshCartLines', () => {
  it('updates price and stock and reports what changed', () => {
    const r = refreshCartLines(draft.cart, [{ id: 1, retail_price: 120, cost_price: 60, current_stock: 1 }]);
    expect(r.cart[0]).toMatchObject({ unit_price: 120, cost_price: 60, current_stock: 1, quantity: 2 });
    expect(r.priceChanged).toEqual(['A']);
    expect(r.shortStock).toEqual(['A']);
  });
  it('clears the device-price mark only once the server has answered for that line', () => {
    const cart = [{ ...draft.cart[0], from_device: true }];
    const row = { id: 1, retail_price: 120, cost_price: 60, current_stock: 9 };
    expect(refreshCartLines(cart, [row]).cart[0]).not.toHaveProperty('from_device');
    expect(refreshCartLines(cart, []).cart[0].from_device).toBe(true);
  });
  it('leaves lines alone when the product was not returned', () => {
    expect(refreshCartLines(draft.cart, []).cart).toEqual(draft.cart);
  });
});
