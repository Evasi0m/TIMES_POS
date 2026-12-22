import { describe, it, expect } from 'vitest';
import {
  fetchByName, nameMatchRank, queryTokens, rankByName, tokenPattern,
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

// A stand-in for Postgres that applies ilike/order/limit for real.
function fakeTable(rows) {
  const toRe = (p) => new RegExp(`^${[...p].map((c) => (c === '%' ? '.*' : c === '_' ? '.' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`, 'isu');
  return () => {
    let out = rows;
    const q = {
      ilike: (col, p) => { const re = toRe(p); out = out.filter((r) => re.test(r[col])); return q; },
      order: (col) => { out = [...out].sort((a, b) => b[col] - a[col]); return q; },
      limit: (n) => { out = out.slice(0, n); return q; },
      then: (ok, no) => Promise.resolve({ data: out, error: null }).then(ok, no),
    };
    return q;
  };
}

describe('fetchByName', () => {
  const names = ['MTP-V002D-1B', 'MTP-VS01L-1B2DF', 'MTP-E201D-7BVDF', AE, 'LA-20WH-8ADF', 'สายหนัง สีดำ 20mm'];
  const table = fakeTable(names.map((name, i) => ({ id: i, name, current_stock: i })));
  const find = async (q) => (await fetchByName(table, q)).data.map((r) => r.name);

  it('finds a half-typed name ending after a dash (shop report, 22 Dec)', async () => {
    expect(await find('mtp-v')).toEqual(['MTP-VS01L-1B2DF', 'MTP-V002D-1B']);
    expect(await find('mtpv')).toEqual(['MTP-VS01L-1B2DF', 'MTP-V002D-1B']);
    expect(await find('mtp-')).toHaveLength(3);
  });
  it('never misses a name while it is being typed, with or without dashes', async () => {
    for (const name of names) {
      for (let n = 1; n <= name.length; n++) {
        const typed = name.slice(0, n);
        expect(await find(typed), typed).toContain(name);
        if (!/\s/.test(typed)) expect(await find(typed.replace(/-/g, '')), typed).toContain(name);
      }
    }
  });
  it('still ignores word order and rejects other models', async () => {
    expect(await find('1200 casio')).toEqual([AE]);
    expect(await find('mtp-x')).toEqual([]);
    expect(tokenPattern('AE1200whl')).toBe('%ae%1200%whl%');
  });
});
