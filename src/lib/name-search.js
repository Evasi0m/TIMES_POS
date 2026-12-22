// Forgiving product-name search shared by every "ชื่อรุ่น" box.
// "AE1200", "ae 1200" and "1200 casio" must all find "CASIO AE-1200WHL-5A".
//
// Use fetchByName(): it always includes the plain "contains what was typed"
// search, so the forgiving part can only ever add results, never lose them.

const NOT_TEXT = /[^\p{L}\p{M}\p{N}]+/gu;
const RUNS = /\p{N}+|[\p{L}\p{M}]+/gu;

/** Lower-case, letters and digits only. */
export function normalizeName(s) {
  return String(s ?? '').toLowerCase().replace(NOT_TEXT, '');
}

/** Words of the query, normalized. Symbol-only words are dropped. */
export function queryTokens(query) {
  return String(query ?? '').split(/\s+/).map(normalizeName).filter(Boolean);
}

/** 'ae1200' → '%ae%1200%', 'mtp-v' → '%mtp%v%'. Takes the word as typed: names
 *  keep their dashes in the database, so a typed dash must stay a gap. */
export function tokenPattern(word) {
  return `%${(String(word).toLowerCase().match(RUNS) || []).join('%')}%`;
}

const typedWords = (query) => String(query ?? '').split(/\s+/).filter((w) => normalizeName(w));
const byStock = (q, limit) => q.order('current_stock', { ascending: false }).limit(limit);

/**
 * Name search against Supabase, best match first.
 * @param build () => sb.from('products').select(...) — must select name and current_stock
 */
export async function fetchByName(build, query, limit = 20) {
  const q = String(query ?? '').trim();
  if (!q) return { data: [], error: null };
  const words = typedWords(q);
  const plain = byStock(build().ilike('name', `%${q}%`), nameSearchFetchLimit(limit));
  if (!words.length) {
    const { data, error } = await plain;
    return { data: (data || []).slice(0, limit), error };
  }
  const [a, b] = await Promise.all([
    plain,
    byStock(words.reduce((s, w) => s.ilike('name', tokenPattern(w)), build()), nameSearchFetchLimit(limit)),
  ]);
  const rows = rankByName(mergeById(a.data, b.data), q, limit);
  if (rows.length) return { data: rows, error: null };
  if (a.error || b.error) return { data: [], error: a.error || b.error };
  // Dash left out between letters ("mtpv"): allow a gap anywhere, then keep
  // only names that really contain the typed letters in one piece.
  const c = await byStock(words.reduce(
    (s, w) => s.ilike('name', `%${[...normalizeName(w)].join('%')}%`), build(),
  ), 1000);
  return { data: rankByName(c.data, q, limit), error: c.error };
}

function mergeById(...lists) {
  const byId = new Map();
  for (const row of lists.flatMap((l) => l || [])) if (!byId.has(row.id)) byId.set(row.id, row);
  return [...byId.values()];
}

function hasRunsInOrder(name, token) {
  let at = 0;
  for (const run of token.match(RUNS) || []) {
    const i = name.indexOf(run, at);
    if (i < 0) return false;
    at = i + run.length;
  }
  return true;
}

/** 3 = whole query in one piece, 2 = every word found, 1 = loose match, 0 = no match. */
export function nameMatchRank(name, query) {
  const tokens = queryTokens(query);
  if (!tokens.length) return 0;
  const n = normalizeName(name);
  if (n.includes(tokens.join(''))) return 3;
  if (tokens.every((t) => n.includes(t))) return 2;
  return tokens.every((t) => hasRunsInOrder(n, t)) ? 1 : 0;
}

/** Matching rows only: best match first, then most stock. */
export function rankByName(rows, query, limit = Infinity) {
  return (rows || [])
    .map((row) => ({ row, rank: nameMatchRank(row?.name, query) }))
    .filter((x) => x.rank > 0)
    .sort((a, b) => b.rank - a.rank
      || (Number(b.row.current_stock) || 0) - (Number(a.row.current_stock) || 0))
    .slice(0, limit)
    .map((x) => x.row);
}

/** Rows to request so ranking has something to choose from. */
function nameSearchFetchLimit(limit) {
  return Math.min(150, Math.max(60, limit * 3));
}
