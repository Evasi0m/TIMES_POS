import { describe, it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { handleRequest, TOOLS, INSTRUCTIONS } from '../supabase/functions/times-pos-mcp/handler.ts';
import { nameKey } from '../supabase/functions/_shared/receive-bill-core.ts';

const PRODUCTS = [
  { id: 12188, name: 'EFV-160D-7AVDF', barcode: null, retail_price: 4500, current_stock: 0 },
  { id: 8492, name: 'EFR-526D-1AVUDF', barcode: '4971850912613', retail_price: 5500, current_stock: 0 },
  { id: 11010, name: 'EFR-539DE-2AVUDF', barcode: '4549526000002', retail_price: 7800, current_stock: 2 },
];
const MAPPINGS = [
  { product_id: 12188, tiktok_sku_id: 's1', tiktok_product_id: 'p1', seller_sku: 'EFV-160D-7A', tiktok_product_name: 'x', warehouse_id: 'w' },
  { product_id: 8492, tiktok_sku_id: 's2', tiktok_product_id: 'p2', seller_sku: 'EFR-526D-1A', tiktok_product_name: 'y', warehouse_id: 'w' },
];

const BILL = {
  supplier_invoice_no: '1312365270',
  bill_subtotal: 15119.06,
  total_qty: 1707,
  vat_amount: 1058.33,
  grand_total: 16177.39,
  items: [
    { model_code: 'CE EFV-160D-7AVDF', barcode: '4549526413094', quantity: 5, unit_cost: 1766.36, line_amount: 8831.8 },
    { model_code: 'CE CN EFR-526D-1AVUDF', barcode: '4971850912613', quantity: 1, unit_cost: 2158.88, line_amount: 2158.88 },
    { model_code: '9CE ACC CASIO ECO WATCH BOX', barcode: '2208850065806', quantity: 1700, unit_cost: 0, line_amount: 0 },
    { model_code: 'CE EFR-539G-2AVUDR', barcode: '4549526435492', quantity: 1, unit_cost: 4128.38, line_amount: 4128.38 },
  ],
};

function makeDeps(over = {}) {
  const deps = {
    config: { resourceUrl: 'https://ref.supabase.co/functions/v1/times-pos-mcp', authorizationServer: 'https://ref.supabase.co/auth/v1' },
    sha256: async (t) => createHash('sha256').update(t).digest('hex'),
    now: () => new Date('2026-12-15T08:00:00Z'),
    authenticate: vi.fn(async (t) => (t === 'good-token' ? { tokenId: 1, userId: 'u-1', label: 'claude-code' } : null)),
    productsByBarcodes: async (bcs) => PRODUCTS.filter((p) => p.barcode && bcs.includes(p.barcode)),
    productsByNameKeys: async (keys) => PRODUCTS.filter((p) => keys.includes(nameKey(p.name))),
    productsByIds: async (ids) => PRODUCTS.filter((p) => ids.includes(p.id)),
    productsByPrefix: async (prefix) => PRODUCTS.filter((p) => p.name.startsWith(prefix)),
    searchProducts: async (q) => PRODUCTS.filter((p) => p.name.includes(q.toUpperCase())),
    mappingsForProducts: async (ids) => MAPPINGS.filter((m) => ids.includes(m.product_id)),
    findActiveInvoice: async (inv) => (inv === '1312365296' ? { id: 6153 } : null),
    cmgSupplier: async () => ({ id: 2, business_name: 'บริษัท เซ็นทรัลเทรดดิ้ง จำกัด', tax_id: '0105500001158' }),
    commitAsUser: vi.fn(async (_uid, payload) => ({
      receive_order: { id: 7000 },
      lines: payload.lines.map((l, i) => ({
        index: i, product_id: l.product_id ?? 99000 + i, product_name: l.product_name, created: !l.product_id,
        stock_after: l.quantity, mapping: l.mapping ? 'saved' : 'none', mapping_error: null,
      })),
    })),
    searchTiktokSkus: async () => [
      { tiktok_sku_id: 'a', seller_sku: 'EFR-539DE-2A', product_name: 'Edifice', quantity: 3 },
      { tiktok_sku_id: 'b', seller_sku: 'GA-2100-1A', product_name: 'G' },
      { tiktok_sku_id: 'c', seller_sku: 'EFR-539DE', product_name: 'Edifice series' },
      { tiktok_sku_id: 'd', seller_sku: 'EFR-539D-1A', product_name: 'Edifice other' },
      { tiktok_sku_id: 'e', seller_sku: 'DW-5600BB-1', product_name: 'G' },
    ],
    mirrorToTiktok: vi.fn(async (items) => items.map((i) => ({ product_id: i.product_id, status: i.skip ? 'skipped' : 'ok' }))),
    backfillTiktokImages: vi.fn(async (ids) => ({ ok: true, synced: ids.length, no_image: 0 })),
    ...over,
  };
  return deps;
}

let seq = 0;
async function rpc(deps, method, params, { token = 'good-token' } = {}) {
  const res = await handleRequest(new Request('https://x/functions/v1/times-pos-mcp', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params }),
  }), deps);
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
}
const call = async (deps, name, args) => {
  const { body } = await rpc(deps, 'tools/call', { name, arguments: args });
  return { isError: body.result.isError, data: body.result.structuredContent, text: body.result.content[0].text };
};

describe('protocol', () => {
  it('rejects requests without a valid token and points the client to OAuth discovery', async () => {
    const deps = makeDeps();
    const res = await handleRequest(new Request('https://x/times-pos-mcp', {
      method: 'POST', headers: { Authorization: 'Bearer nope' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    }), deps);
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe(
      'Bearer resource_metadata="https://ref.supabase.co/functions/v1/times-pos-mcp/oauth-protected-resource"',
    );
    const throwing = makeDeps({ authenticate: async () => { throw new Error('bad jwt'); } });
    expect((await rpc(throwing, 'tools/list', {})).status).toBe(401);
  });

  it('serves RFC 9728 protected resource metadata without auth', async () => {
    const res = await handleRequest(new Request('https://x/times-pos-mcp/oauth-protected-resource'), makeDeps());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      resource: 'https://ref.supabase.co/functions/v1/times-pos-mcp',
      authorization_servers: ['https://ref.supabase.co/auth/v1'],
      bearer_methods_supported: ['header'],
      resource_name: 'TIMES POS',
    });
  });

  it('initialize negotiates the version and sends the shop rules', async () => {
    const { body } = await rpc(makeDeps(), 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't' } });
    expect(body.result.protocolVersion).toBe('2025-03-26');
    expect(body.result.capabilities.tools).toBeDefined();
    expect(body.result.instructions).toBe(INSTRUCTIONS);
    const r2 = await rpc(makeDeps(), 'initialize', { protocolVersion: '1999-01-01' });
    expect(r2.body.result.protocolVersion).toBe('2025-06-18');
  });

  it('notifications get 202, unknown methods -32601, GET 405', async () => {
    const deps = makeDeps();
    const n = await handleRequest(new Request('https://x', {
      method: 'POST', headers: { Authorization: 'Bearer good-token' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    }), deps);
    expect(n.status).toBe(202);
    expect((await rpc(deps, 'resources/list', {})).body.error.code).toBe(-32601);
    expect((await handleRequest(new Request('https://x', { method: 'GET' }), deps)).status).toBe(405);
  });

  it('lists the four tools', async () => {
    const { body } = await rpc(makeDeps(), 'tools/list', {});
    expect(body.result.tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name));
  });
});

describe('preview → commit', () => {
  it('previews: drops the watch box, matches two lines, asks about the new one', async () => {
    const { isError, data } = await call(makeDeps(), 'preview_receive_bills', { bills: [BILL] });
    expect(isError).toBe(false);
    const b = data.bills[0];
    expect(b.status).toBe('needs_decisions');
    expect(b.dropped[0].model_code).toMatch(/WATCH BOX/);
    expect(b.lines.map((l) => l.match)).toEqual(['matched', 'matched', 'unmatched']);
    expect(b.lines[2].candidates.map((c) => c.name)).toEqual(['EFR-539DE-2AVUDF']);
    expect(b.preview_id).toMatch(/^[0-9a-f]{32}$/);
  });

  it('commit needs the user confirmation and the same bill as previewed', async () => {
    const deps = makeDeps();
    const { data } = await call(deps, 'preview_receive_bills', { bills: [BILL] });
    const pid = data.bills[0].preview_id;
    const decisions = [{ line: 3, new_product: { retail_price: 7800 }, tiktok_skip: true }];

    const noConfirm = await call(deps, 'commit_receive_bill', { bill: BILL, preview_id: pid, decisions });
    expect(noConfirm.isError).toBe(true);
    expect(noConfirm.text).toMatch(/confirmed_by_user/);

    const changed = { ...BILL, items: [{ ...BILL.items[0], quantity: 6, line_amount: 10598.16 }, ...BILL.items.slice(1)] };
    const r = await call(deps, 'commit_receive_bill', { bill: changed, preview_id: pid, decisions, confirmed_by_user: true });
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/preview_id ไม่ตรง/);
    expect(deps.commitAsUser).not.toHaveBeenCalled();
  });

  it('refuses while the new line has no retail price; nothing is written', async () => {
    const deps = makeDeps();
    const { data } = await call(deps, 'preview_receive_bills', { bills: [BILL] });
    const r = await call(deps, 'commit_receive_bill', {
      bill: BILL, preview_id: data.bills[0].preview_id, decisions: [], confirmed_by_user: true,
    });
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/แถว 4/);
    expect(deps.commitAsUser).not.toHaveBeenCalled();
  });

  it('commits as the token user, then mirrors stock to TikTok (skip kept)', async () => {
    const deps = makeDeps();
    const { data } = await call(deps, 'preview_receive_bills', { bills: [BILL] });
    const r = await call(deps, 'commit_receive_bill', {
      bill: BILL,
      preview_id: data.bills[0].preview_id,
      decisions: [{ line: 3, new_product: { retail_price: 7800 }, tiktok_skip: true }],
      confirmed_by_user: true,
    });
    expect(r.isError).toBe(false);
    const [uid, payload] = deps.commitAsUser.mock.calls[0];
    expect(uid).toBe('u-1');
    expect(payload.header).toMatchObject({
      created_via: 'mcp', supplier_id: 2, supplier_invoice_no: '1312365270',
      receive_date: '2026-12-15T00:00:00+07:00', vat_rate: 7, notes: 'MCP · claude-code · 3 รายการ',
    });
    expect(payload.lines.map((l) => l.product_id ?? l.new_product.name)).toEqual([12188, 8492, 'EFR-539G-2AVUDR']);
    expect(payload.lines[2].new_product).toEqual({ name: 'EFR-539G-2AVUDR', barcode: '4549526435492', retail_price: 7800 });
    expect(payload.lines.every((l) => !/WATCH BOX/.test(l.product_name))).toBe(true);

    const items = deps.mirrorToTiktok.mock.calls[0][0];
    expect(items).toEqual([
      expect.objectContaining({ receive_order_id: 7000, product_id: 12188, tiktok_sku_id: 's1', pos_stock_after: 5, skip: false }),
      expect.objectContaining({ product_id: 8492, tiktok_sku_id: 's2', skip: false }),
      expect.objectContaining({ product_id: 99002, skip: true }),
    ]);
    expect(r.data).toMatchObject({ saved: true, receive_order_id: 7000, total_with_vat: payload.header.total_value });
  });

  it('pulls TikTok photos for newly paired products that came without an image', async () => {
    const deps = makeDeps();
    const { data } = await call(deps, 'preview_receive_bills', { bills: [BILL] });
    const r = await call(deps, 'commit_receive_bill', {
      bill: BILL, preview_id: data.bills[0].preview_id, confirmed_by_user: true,
      decisions: [{ line: 3, new_product: { retail_price: 7800 }, tiktok_sku: { tiktok_sku_id: 't9', seller_sku: 'EFR-539G-2A' } }],
    });
    expect(r.isError).toBe(false);
    expect(deps.backfillTiktokImages).toHaveBeenCalledWith([99002]);
    expect(r.data.tiktok_images).toEqual({ requested: 1, synced: 1, no_image: 0 });
  });

  it('skips the photo pull when the picked SKU already has an image, and reports a failed pull', async () => {
    const withImage = makeDeps();
    const p1 = await call(withImage, 'preview_receive_bills', { bills: [BILL] });
    await call(withImage, 'commit_receive_bill', {
      bill: BILL, preview_id: p1.data.bills[0].preview_id, confirmed_by_user: true,
      decisions: [{ line: 3, new_product: { retail_price: 7800 }, tiktok_sku: { tiktok_sku_id: 't9', seller_sku: 'EFR-539G-2A', image_url: 'https://img/x.jpg' } }],
    });
    expect(withImage.backfillTiktokImages).not.toHaveBeenCalled();

    const failing = makeDeps({ backfillTiktokImages: async () => { throw new Error('timeout'); } });
    const p2 = await call(failing, 'preview_receive_bills', { bills: [BILL] });
    const r = await call(failing, 'commit_receive_bill', {
      bill: BILL, preview_id: p2.data.bills[0].preview_id, confirmed_by_user: true,
      decisions: [{ line: 3, new_product: { retail_price: 7800 }, tiktok_sku: { tiktok_sku_id: 't9', seller_sku: 'EFR-539G-2A' } }],
    });
    expect(r.data.saved).toBe(true);
    expect(r.data.tiktok_images.error).toMatch(/timeout/);
  });

  it('a TikTok failure after saving is reported, not thrown', async () => {
    const deps = makeDeps({ mirrorToTiktok: async () => { throw new Error('token expired'); } });
    const { data } = await call(deps, 'preview_receive_bills', { bills: [BILL] });
    const r = await call(deps, 'commit_receive_bill', {
      bill: BILL, preview_id: data.bills[0].preview_id,
      decisions: [{ line: 3, new_product: { retail_price: 7800 }, tiktok_skip: true }], confirmed_by_user: true,
    });
    expect(r.isError).toBe(false);
    expect(r.data.saved).toBe(true);
    expect(r.data.tiktok.error).toMatch(/token expired/);
  });

  it('duplicate invoice previews as blocked and cannot commit', async () => {
    const deps = makeDeps();
    const dup = { ...BILL, supplier_invoice_no: '1312365296' };
    const { data } = await call(deps, 'preview_receive_bills', { bills: [dup] });
    expect(data.bills[0].status).toBe('blocked');
    const r = await call(deps, 'commit_receive_bill', {
      bill: dup, preview_id: data.bills[0].preview_id,
      decisions: [{ line: 3, new_product: { retail_price: 7800 }, tiktok_skip: true }], confirmed_by_user: true,
    });
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/#6153/);
  });

  it('an unreadable bill comes back as invalid with reasons', async () => {
    const { data } = await call(makeDeps(), 'preview_receive_bills', { bills: [{ ...BILL, supplier_invoice_no: '12' }] });
    expect(data.bills[0]).toMatchObject({ status: 'invalid' });
    expect(data.bills[0].errors.join()).toMatch(/10 หลัก/);
  });
});

describe('search tools', () => {
  it('search_tiktok_skus keeps same-model SKUs only', async () => {
    const { data } = await call(makeDeps(), 'search_tiktok_skus', { query: 'EFR-539DE-2AVUDF' });
    expect(data.skus.map((s) => [s.seller_sku, s.match])).toEqual([
      ['EFR-539DE-2A', 'same_model'], ['EFR-539DE', 'series_listing'], ['EFR-539D-1A', 'other_model'],
    ]);
    expect(data.skus[0].same_model).toBe(true);
    const ubb = await call(makeDeps(), 'search_tiktok_skus', { query: 'DW-5600UBB-1DR' });
    expect(ubb.data.skus.every((s) => s.match !== 'same_model')).toBe(true);
  });

  it('search_products returns TikTok links', async () => {
    const { data } = await call(makeDeps(), 'search_products', { query: 'efv-160' });
    expect(data.products[0]).toMatchObject({ id: 12188, tiktok: [{ seller_sku: 'EFV-160D-7A' }] });
  });
});
