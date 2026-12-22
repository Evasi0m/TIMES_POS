import { describe, it, expect } from 'vitest';
import {
  applyNameSearch, nameMatchRank, queryTokens, rankByName, tokenPattern,
} from '../src/lib/name-search.js';

const AE = 'CASIO AE-1200WHL-5A';

describe('nameMatchRank', () => {
  it.each(['AE-1200', 'AE1200', 'ae 1200', 'casio 1200', '1200 casio', 'AE1200WHL5A', 'casio ae1200'])(
    'finds AE-1200 from "%s"', (q) => expect(nameMatchRank(AE, q)).toBeGreaterThan(0));

  it('does not match other models or empty queries', () => {
    expect(nameMatchRank(AE, 'AE1300')).toBe(0);
    expect(nameMatchRank(AE, 'seiko 1200')).toBe(0);
    expect(nameMatchRank(AE, ' - ')).toBe(0);
  });

  it('keeps Thai vowels and tone marks', () => {
    expect(queryTokens('สายหนัง 20')).toEqual(['สายหนัง', '20']);
    expect(nameMatchRank('สายหนัง สีดำ 20mm', 'สายหนัง 20')).toBeGreaterThan(0);
  });
});

describe('rankByName', () => {
  it('puts exact text first, then stock', () => {
    const rows = [
      { name: 'CASIO GMW-B5600D', current_stock: 9 },
      { name: 'CASIO B5600X', current_stock: 1 },
      { name: 'CASIO B5600Y', current_stock: 5 },
      { name: 'CASIO BA-56-600', current_stock: 99 },
    ];
    expect(rankByName(rows, 'casio b5600').map((r) => r.name))
      .toEqual(['CASIO B5600Y', 'CASIO B5600X', 'CASIO GMW-B5600D']);
  });
});

describe('server filter', () => {
  it('splits letters and digits, and drops wildcard characters', () => {
    expect(tokenPattern('ae1200whl')).toBe('%ae%1200%whl%');
    const calls = [];
    const b = { ilike: (c, p) => { calls.push([c, p]); return b; } };
    applyNameSearch(b, 'casio 12_0%');
    expect(calls).toEqual([['name', '%casio%'], ['name', '%120%']]);
  });
});
