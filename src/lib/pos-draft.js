// The unfinished POS bill, kept while the cashier visits another page or
// reloads. sessionStorage on purpose: it belongs to one browser tab, so a
// second tab never opens with the same cart and sells it twice.

const KEY = 'times-pos.pos.draft';
export const POS_DRAFT_MAX_AGE_MS = 12 * 60 * 60 * 1000;

function store() {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { return null; }
}

export function clearPosDraft() {
  try { store()?.removeItem(KEY); } catch { /* storage blocked */ }
}

/** Saves the bill; an empty cart clears the draft. */
export function savePosDraft(userId, draft, now = Date.now()) {
  if (!draft?.cart?.length) { clearPosDraft(); return; }
  try {
    store()?.setItem(KEY, JSON.stringify({ userId: userId || null, savedAt: now, draft }));
  } catch { /* storage blocked or full: the cart still works in memory */ }
}

/** The saved bill for this user, or null (none, too old, or another user's). */
export function loadPosDraft(userId, now = Date.now()) {
  try {
    const raw = store()?.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const age = now - Number(saved?.savedAt);
    const ok = saved?.userId === (userId || null)
      && age >= 0 && age <= POS_DRAFT_MAX_AGE_MS
      && Array.isArray(saved?.draft?.cart) && saved.draft.cart.length > 0;
    if (!ok) { clearPosDraft(); return null; }
    return saved.draft;
  } catch {
    clearPosDraft();
    return null;
  }
}

/**
 * Bring restored cart lines up to date with the products table.
 * @returns {{ cart: object[], priceChanged: string[], shortStock: string[] }}
 */
export function refreshCartLines(cart, products) {
  const byId = new Map((products || []).map((p) => [p.id, p]));
  const priceChanged = [];
  const shortStock = [];
  const next = cart.map((l) => {
    const p = byId.get(l.product_id);
    if (!p) return l;
    const price = Number(p.retail_price) || 0;
    const stock = Number(p.current_stock) || 0;
    if (price !== Number(l.unit_price)) priceChanged.push(l.product_name);
    if (stock < l.quantity) shortStock.push(l.product_name);
    const { from_device: _checked, ...line } = l;
    return { ...line, unit_price: price, cost_price: Number(p.cost_price) || 0, current_stock: stock };
  });
  return { cart: next, priceChanged, shortStock };
}
