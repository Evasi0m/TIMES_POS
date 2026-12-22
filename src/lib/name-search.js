// Forgiving product-name search shared by every "ชื่อรุ่น" box.
// "AE1200", "ae 1200" and "1200 casio" must all find "CASIO AE-1200WHL-5A".
//
// Two halves, always used together:
//   applyNameSearch()  — a deliberately loose server filter
//   rankByName()       — drops/orders the rows with the exact rule, best first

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

/** 'ae1200' → '%ae%1200%' — tolerates any separator where letters meet digits. */
export function tokenPattern(token) {
  return `%${(token.match(RUNS) || []).join('%')}%`;
}

/** AND one ilike per word onto a Supabase query. */
export function applyNameSearch(builder, query, column = 'name') {
  return queryTokens(query).reduce((q, t) => q.ilike(column, tokenPattern(t)), builder);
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
export function nameSearchFetchLimit(limit) {
  return Math.min(150, Math.max(60, limit * 3));
}
