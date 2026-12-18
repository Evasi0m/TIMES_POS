// MCP (Model Context Protocol) server for TIMES POS — protocol + tools.
// Transport: Streamable HTTP, stateless, JSON responses (no SSE).
// I/O (database, TikTok) comes in through `Deps`, so this file has no
// runtime-specific imports and is unit-tested with vitest
// (tests/times-pos-mcp-handler.test.js). index.ts wires the real deps.

import {
  buildHeader,
  buildPreview,
  canonicalBill,
  candidatePrefixes,
  tiktokSearchVariants,
  digits,
  nameKey,
  normalizeBill,
  resolveCommit,
  startOfTodayBangkok,
  type BillInput,
  type LineDecision,
  type Lookups,
  type MappingRef,
  type NormalizedBill,
  type ProductRef,
} from '../_shared/receive-bill-core.ts';

export const SERVER_INFO = { name: 'times-pos', version: '1.0.0' };
export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
export const MAX_BILLS_PER_PREVIEW = 10;

export interface Agent { tokenId: number; userId: string; label: string }

export interface CommitResultLine {
  index: number; product_id: number; product_name: string; created: boolean;
  stock_after: number; mapping: 'saved' | 'failed' | 'none'; mapping_error: string | null;
}

export interface Deps {
  /** Public MCP URL and the OAuth authorization server (Supabase Auth issuer). */
  config: { resourceUrl: string; authorizationServer: string };
  /**
   * Bearer → agent, or null. Accepts an MCP token (tpm_…, stamps
   * last_used_at) or a Supabase OAuth access token issued to an AI client.
   */
  authenticate(token: string): Promise<Agent | null>;
  productsByBarcodes(barcodes: string[]): Promise<ProductRef[]>;
  productsByNameKeys(keys: string[]): Promise<ProductRef[]>;
  productsByIds(ids: number[]): Promise<ProductRef[]>;
  productsByPrefix(prefix: string, limit: number): Promise<ProductRef[]>;
  searchProducts(query: string, limit: number): Promise<ProductRef[]>;
  mappingsForProducts(ids: number[]): Promise<MappingRef[]>;
  findActiveInvoice(invoiceNo: string): Promise<{ id: number; date?: string } | null>;
  cmgSupplier(): Promise<{ id: number; business_name?: string | null; tax_id?: string | null } | null>;
  /** Run commit_receive_bill as the agent's user, in one transaction. */
  commitAsUser(userId: string, payload: unknown): Promise<{ receive_order: { id: number }; lines: CommitResultLine[] }>;
  searchTiktokSkus(query: string, variants: string[]): Promise<Record<string, unknown>[]>;
  mirrorToTiktok(items: Record<string, unknown>[]): Promise<Record<string, unknown>[]>;
  /** Pull product photos from TikTok for newly paired products (tiktok-product-image-backfill). */
  backfillTiktokImages(productIds: number[]): Promise<Record<string, unknown>>;
  sha256(text: string): Promise<string>;
  now(): Date;
}

// ─── Server instructions (sent on initialize; every client sees them) ────

export const INSTRUCTIONS = `TIMES POS — รับสินค้าเข้าสต็อกจากบิล CMG (บริษัท เซ็นทรัลเทรดดิ้ง) ของร้านนาฬิกา
Receive CMG supplier bills into the shop's POS stock. Stock must never drift, so follow every rule.

Flow (always in this order):
1. Read each bill photo yourself into the bill schema (supplier_invoice_no = 10-digit "เลขที่" top-right; items: model_code, barcode = 13-digit "รหัสสินค้า", quantity, unit_cost = ราคาต่อหน่วย (pre-VAT), line_amount = จำนวนเงิน; footer: bill_subtotal = ราคารวม, total_qty = จำนวนสินค้าขาย + แถม as printed, vat_amount, grand_total = จำนวนเงินรวม). Copy every line, including 0.00 lines — the server drops free lines itself.
2. Call preview_receive_bills. It matches lines and lists what is unsure.
3. ASK THE USER about every line whose "needs" is not empty, and about footer_issues. Never decide those yourself:
   - a new product needs its retail price (ราคาป้าย) from the user (or from a supplier price list the user gave you);
   - an unmatched/conflict line needs the user to pick a product_id from candidates/search_products, or confirm it is new;
   - TikTok: pick a SKU with search_tiktok_skus (seller SKU must be the same model), or skip; confirm a "suspect" mapping only if the user says it is right.
4. Show the user a summary per bill (lines, pieces, totals, new products with prices, TikTok actions) and get an explicit yes.
5. Call commit_receive_bill once per bill with the same bill, its preview_id, the decisions, confirmed_by_user: true.
Rules the server enforces: free 0.00 lines (e.g. CASIO ECO WATCH BOX) never enter stock; barcode on the bill must match the product; no duplicate invoice; no product twice in a bill; new products need a retail price and use the bill's barcode. Never retry a refused commit with changed numbers — re-read the bill and preview again.`;

// ─── Tool definitions ──────────────────────────────────────────────────

const billSchema = {
  type: 'object',
  required: ['supplier_invoice_no', 'items'],
  properties: {
    supplier_invoice_no: { type: 'string', description: '10-digit เลขที่ (top right of the bill)' },
    bill_subtotal: { type: 'number', description: 'ราคารวม (pre-VAT)' },
    total_qty: { type: 'integer', description: 'piece count printed at the bottom of the quantity column' },
    vat_amount: { type: 'number', description: 'บวก VAT 7%' },
    grand_total: { type: 'number', description: 'จำนวนเงินรวม' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: ['model_code', 'quantity', 'unit_cost', 'line_amount'],
        properties: {
          model_code: { type: 'string', description: 'รายการสินค้า as printed (prefixes CE/CB/CN are removed by the server)' },
          barcode: { type: 'string', description: '13-digit รหัสสินค้า' },
          quantity: { type: 'integer' },
          unit_cost: { type: 'number', description: 'ราคาต่อหน่วย, pre-VAT' },
          line_amount: { type: 'number', description: 'จำนวนเงิน' },
        },
      },
    },
  },
};

const decisionSchema = {
  type: 'object',
  required: ['line'],
  properties: {
    line: { type: 'integer', description: '"line" from the preview' },
    product_id: { type: 'integer', description: 'existing product the user chose' },
    new_product: {
      type: 'object',
      required: ['retail_price'],
      properties: {
        retail_price: { type: 'number', description: 'ราคาป้าย the user gave' },
        name: { type: 'string', description: 'defaults to the model code' },
        barcode: { type: 'string', description: 'defaults to the bill barcode; must equal it' },
      },
    },
    tiktok_sku: {
      type: 'object',
      required: ['tiktok_sku_id'],
      description: 'a SKU object from search_tiktok_skus',
      properties: {
        tiktok_sku_id: { type: 'string' }, tiktok_product_id: { type: 'string' }, seller_sku: { type: 'string' },
        product_name: { type: 'string' }, warehouse_id: { type: 'string' }, image_url: { type: 'string' },
      },
    },
    tiktok_skip: { type: 'boolean', description: 'do not sync this line to TikTok' },
    tiktok_confirm_existing: { type: 'boolean', description: 'user confirmed a "suspect" stored mapping' },
  },
};

export const TOOLS = [
  {
    name: 'preview_receive_bills',
    title: 'Preview CMG bills',
    description: 'Check 1–10 CMG bills against the POS catalog. Read-only. Returns per bill: status (ready / needs_decisions / blocked), dropped free lines, each line\'s match, TikTok state and "needs" (questions for the user), footer issues, totals and a preview_id for commit.',
    inputSchema: { type: 'object', required: ['bills'], properties: { bills: { type: 'array', items: billSchema, maxItems: MAX_BILLS_PER_PREVIEW } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'commit_receive_bill',
    title: 'Save one CMG bill into stock',
    description: 'Save ONE previewed bill: creates new products, the receive order, stock, TikTok mappings in one transaction, then syncs stock to TikTok. Only after the user confirmed the summary. Refused if the bill differs from its preview or any line is still undecided.',
    inputSchema: {
      type: 'object',
      required: ['bill', 'preview_id', 'confirmed_by_user'],
      properties: {
        bill: billSchema,
        preview_id: { type: 'string' },
        decisions: { type: 'array', items: decisionSchema },
        footer_confirmed: { type: 'boolean', description: 'user checked footer_issues against the paper bill' },
        confirmed_by_user: { type: 'boolean', const: true },
        mirror_tiktok: { type: 'boolean', default: true },
      },
    },
    annotations: { destructiveHint: false, idempotentHint: false },
  },
  {
    name: 'search_products',
    title: 'Search POS products',
    description: 'Find products by model text or barcodes. Read-only.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, barcodes: { type: 'array', items: { type: 'string' } } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'search_tiktok_skus',
    title: 'Search TikTok Shop SKUs',
    description: 'Search the shop\'s TikTok listings by model. Read-only. Use a returned SKU object as decisions[].tiktok_sku only if its seller_sku is the same model.',
    inputSchema: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } },
    annotations: { readOnlyHint: true },
  },
];

// ─── Lookups ───────────────────────────────────────────────────────────

async function loadLookups(deps: Deps, bills: NormalizedBill[], extraIds: number[] = []): Promise<Lookups> {
  const lines = bills.flatMap((b) => b.lines);
  const barcodes = [...new Set(lines.map((l) => l.barcode).filter(Boolean) as string[])];
  const keys = [...new Set(lines.map((l) => nameKey(l.model_code)))];
  const [byBc, byNm, byIds] = await Promise.all([
    barcodes.length ? deps.productsByBarcodes(barcodes) : [],
    keys.length ? deps.productsByNameKeys(keys) : [],
    extraIds.length ? deps.productsByIds(extraIds) : [],
  ]);
  const lk: Lookups = { byBarcode: new Map(), byName: new Map(), byId: new Map(), candidates: new Map(), mappings: new Map() };
  for (const p of [...byBc, ...byNm, ...byIds]) {
    lk.byId.set(p.id, p);
    if (p.barcode) lk.byBarcode.set(digits(p.barcode), p);
    lk.byName.set(nameKey(p.name), p);
  }
  // Candidates only for lines that found nothing (asked to the user).
  for (const b of bills) {
    for (const l of b.lines) {
      if ((l.barcode && lk.byBarcode.has(l.barcode)) || lk.byName.has(nameKey(l.model_code))) continue;
      const found: ProductRef[] = [];
      for (const prefix of candidatePrefixes(l.model_code)) {
        for (const p of await deps.productsByPrefix(prefix, 8)) {
          if (!found.some((f) => f.id === p.id)) found.push(p);
        }
        if (found.length >= 5) break;
      }
      lk.candidates.set(l.index, found.slice(0, 8));
      for (const p of found) lk.byId.set(p.id, p);
    }
  }
  const ids = [...lk.byId.keys()];
  for (const m of ids.length ? await deps.mappingsForProducts(ids) : []) {
    const list = lk.mappings.get(m.product_id) || [];
    list.push(m);
    lk.mappings.set(m.product_id, list);
  }
  return lk;
}

const previewId = async (deps: Deps, bill: NormalizedBill) => (await deps.sha256('pv1|' + canonicalBill(bill))).slice(0, 32);

// ─── Tools ─────────────────────────────────────────────────────────────

class ToolError extends Error {}

async function toolPreview(deps: Deps, args: { bills?: BillInput[] }) {
  const bills = Array.isArray(args?.bills) ? args.bills : [];
  if (!bills.length) throw new ToolError('bills ว่าง');
  if (bills.length > MAX_BILLS_PER_PREVIEW) throw new ToolError(`สูงสุด ${MAX_BILLS_PER_PREVIEW} บิลต่อครั้ง`);
  const out: unknown[] = [];
  const seenInv = new Set<string>();
  for (const raw of bills) {
    const { bill, errors } = normalizeBill(raw);
    if (!bill) {
      out.push({ supplier_invoice_no: String(raw?.supplier_invoice_no ?? ''), status: 'invalid', errors });
      continue;
    }
    // Lookups per bill: candidate keys are line indexes within the bill.
    const lk = await loadLookups(deps, [bill]);
    const dup = await deps.findActiveInvoice(bill.supplier_invoice_no);
    const pv = buildPreview(bill, lk, { duplicateOf: dup });
    if (seenInv.has(bill.supplier_invoice_no)) pv.blocking.push('เลขบิลซ้ำกับบิลอื่นในชุดนี้'), (pv.status = 'blocked');
    seenInv.add(bill.supplier_invoice_no);
    out.push({ ...pv, preview_id: await previewId(deps, bill) });
  }
  return { bills: out };
}

async function toolCommit(deps: Deps, agent: Agent, args: {
  bill?: BillInput; preview_id?: string; decisions?: LineDecision[];
  footer_confirmed?: boolean; confirmed_by_user?: boolean; mirror_tiktok?: boolean;
}) {
  if (args?.confirmed_by_user !== true) {
    throw new ToolError('ต้องสรุปให้ผู้ใช้ดูและได้คำยืนยันก่อน แล้วส่ง confirmed_by_user: true');
  }
  const { bill, errors } = normalizeBill(args?.bill as BillInput);
  if (!bill) throw new ToolError(errors.join('\n'));
  if (!args.preview_id || args.preview_id !== await previewId(deps, bill)) {
    throw new ToolError('preview_id ไม่ตรงกับบิลนี้ — บิลต่างจากตอน preview เรียก preview_receive_bills ใหม่');
  }
  const decisions = Array.isArray(args.decisions) ? args.decisions : [];
  const extraIds = decisions.map((d) => Number(d?.product_id)).filter((n) => Number.isInteger(n) && n > 0);
  const lk = await loadLookups(deps, [bill], extraIds);
  const dup = await deps.findActiveInvoice(bill.supplier_invoice_no);
  const pv = buildPreview(bill, lk, { duplicateOf: dup });
  const resolved = resolveCommit(pv, decisions, lk, { footerConfirmed: args.footer_confirmed === true });
  if (!resolved.lines) throw new ToolError(resolved.errors.join('\n'));

  const header = buildHeader(bill.supplier_invoice_no, resolved.lines, {
    receiveDate: startOfTodayBangkok(deps.now()),
    supplier: await deps.cmgSupplier(),
    client: agent.label,
  });
  const result = await deps.commitAsUser(agent.userId, { header, lines: resolved.lines });

  // TikTok mirror — outside the DB transaction; failures are reported, the receive stands.
  let tiktok: unknown = 'skipped (mirror_tiktok: false)';
  if (args.mirror_tiktok !== false) {
    const items = resolved.mirror!.map((plan, i) => {
      const saved = result.lines[i];
      const m = (plan.mapping || {}) as Record<string, unknown>;
      return plan.skip || !plan.mapping
        ? { receive_order_id: result.receive_order.id, product_id: saved.product_id, pos_stock_after: saved.stock_after, skip: true, sync_operation: 'receive' }
        : {
          receive_order_id: result.receive_order.id,
          product_id: saved.product_id,
          tiktok_product_id: m.tiktok_product_id ?? null,
          tiktok_sku_id: m.tiktok_sku_id,
          warehouse_id: m.warehouse_id ?? null,
          pos_stock_after: saved.stock_after,
          seller_sku: m.seller_sku ?? null,
          tiktok_product_name: m.tiktok_product_name ?? m.product_name ?? null,
          skip: false,
          sync_operation: 'receive',
        };
    });
    try {
      tiktok = await deps.mirrorToTiktok(items);
    } catch (e) {
      tiktok = { error: `TikTok sync ไม่สำเร็จ: ${(e as Error).message} — บันทึกรับเข้าแล้ว ให้ผู้ใช้ไปซิงก์ที่ Stock Control` };
    }
  }

  // Photos: a catalog SKU usually carries no image, so pull it from the
  // TikTok listing for every newly paired product that got none (the app
  // does the same after pairing). Best-effort, never undoes the receive.
  const needImages = result.lines
    .filter((l, i) => l.mapping === 'saved' && !resolved.lines![i].mapping?.image_url)
    .map((l) => l.product_id);
  let tiktokImages: unknown = null;
  if (needImages.length) {
    try {
      const r = await deps.backfillTiktokImages(needImages);
      tiktokImages = { requested: needImages.length, synced: r.synced ?? null, no_image: r.no_image ?? null };
    } catch (e) {
      tiktokImages = { requested: needImages.length, error: `ดึงรูปจาก TikTok ไม่สำเร็จ: ${(e as Error).message}` };
    }
  }

  return {
    saved: true,
    receive_order_id: result.receive_order.id,
    supplier_invoice_no: bill.supplier_invoice_no,
    total_with_vat: header.total_value,
    dropped_free_lines: bill.dropped,
    lines: result.lines.map((l) => ({
      line: pv.lines[l.index]?.line, product_id: l.product_id, product_name: l.product_name,
      created: l.created, stock_after: l.stock_after, tiktok_mapping: l.mapping, tiktok_mapping_error: l.mapping_error,
    })),
    tiktok,
    tiktok_images: tiktokImages,
  };
}

async function toolSearchProducts(deps: Deps, args: { query?: string; barcodes?: string[] }) {
  const barcodes = (Array.isArray(args?.barcodes) ? args.barcodes : []).map(digits).filter(Boolean);
  const query = String(args?.query ?? '').trim();
  if (!barcodes.length && query.length < 2) throw new ToolError('ส่ง query (อย่างน้อย 2 ตัวอักษร) หรือ barcodes');
  const found = new Map<number, ProductRef>();
  for (const p of barcodes.length ? await deps.productsByBarcodes(barcodes) : []) found.set(p.id, p);
  for (const p of query ? await deps.searchProducts(query, 20) : []) found.set(p.id, p);
  const ids = [...found.keys()];
  const maps = ids.length ? await deps.mappingsForProducts(ids) : [];
  return {
    products: [...found.values()].map((p) => ({
      ...p,
      tiktok: maps.filter((m) => m.product_id === p.id).map((m) => ({ seller_sku: m.seller_sku, tiktok_sku_id: m.tiktok_sku_id })),
    })),
  };
}

async function toolSearchTiktok(deps: Deps, args: { query?: string }) {
  const query = String(args?.query ?? '').trim();
  if (query.length < 3) throw new ToolError('query อย่างน้อย 3 ตัวอักษร');
  const norm = (v: unknown) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const q = norm(query);
  const skus = await deps.searchTiktokSkus(query, tiktokSearchVariants(query));
  // 3 = same model (rest of the code is only a letter suffix: GA-2100-1A1 ⟵ GA-2100-1A1DR)
  // 2 = series listing (SKU is a shorter code of the model: GA-2100VB ⟵ GA-2100VB-1ADR)
  // 1 = same series family, different model — shown so the user can compare
  const series = norm(candidatePrefixes(query).slice(-1)[0] || query.slice(0, 6));      // EFR-539
  const scored = skus
    .map((s) => {
      const sku = norm(s.seller_sku);
      let score = 0;
      if (sku && sku.length >= 4) {
        if (sku === q || (q.startsWith(sku) && /^[A-Z]+$/.test(q.slice(sku.length)))) score = 3;
        else if (q.startsWith(sku)) score = 2;
        else if (series.length >= 4 && sku.startsWith(series)) score = 1;
      }
      return { s, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 15)
    .map(({ s, score }) => ({
      tiktok_sku_id: s.tiktok_sku_id, tiktok_product_id: s.tiktok_product_id, seller_sku: s.seller_sku,
      product_name: s.product_name, warehouse_id: s.warehouse_id, tiktok_stock: s.quantity ?? null,
      image_url: s.image_url ?? s.sku_image_url ?? null,
      same_model: score === 3,
      match: score === 3 ? 'same_model' : score === 2 ? 'series_listing' : 'other_model',
    }));
  return { query, skus: scored, note: scored.length ? undefined : 'ไม่พบ listing ที่ตรงรุ่น — ถ้าเป็นสินค้าใหม่ใช้ tiktok_skip' };
}

// ─── JSON-RPC over HTTP ─────────────────────────────────────────────────

type Json = Record<string, unknown>;
const rpcResult = (id: unknown, result: unknown) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'WWW-Authenticate',
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', ...extra } });

/** RFC 9728 protected resource metadata — where AI clients find the login. */
export function protectedResourceMetadata(deps: Deps) {
  return {
    resource: deps.config.resourceUrl,
    authorization_servers: [deps.config.authorizationServer],
    bearer_methods_supported: ['header'],
    resource_name: 'TIMES POS',
  };
}

export const METADATA_PATH = 'oauth-protected-resource';

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const path = new URL(req.url).pathname;
  if (req.method === 'GET' && path.endsWith('/' + METADATA_PATH)) {
    return json(protectedResourceMetadata(deps));
  }
  if (req.method !== 'POST') return json(rpcError(null, -32000, 'Use POST (stateless MCP, no SSE stream)'), 405, { Allow: 'POST, OPTIONS' });

  const token = (req.headers.get('authorization') || '').replace(/^bearer\s+/i, '').trim();
  const agent = token ? await deps.authenticate(token).catch(() => null) : null;
  if (!agent) {
    const metadataUrl = `${deps.config.resourceUrl}/${METADATA_PATH}`;
    return json(rpcError(null, -32001, 'Unauthorized: sign in (OAuth) or send Authorization: Bearer <TIMES POS MCP token>'), 401,
      { 'WWW-Authenticate': `Bearer resource_metadata="${metadataUrl}"` });
  }

  let msg: Json;
  try {
    msg = await req.json();
  } catch {
    return json(rpcError(null, -32700, 'Parse error'), 400);
  }
  if (Array.isArray(msg)) return json(rpcError(null, -32600, 'Batch requests are not supported'), 400);
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return json(rpcError(msg?.id ?? null, -32600, 'Invalid Request'), 400);
  }
  const isNotification = !('id' in msg);
  if (isNotification) return new Response(null, { status: 202, headers: CORS });

  const id = msg.id;
  const params = (msg.params || {}) as Json;
  switch (msg.method) {
    case 'initialize': {
      const asked = String(params.protocolVersion || '');
      return json(rpcResult(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      }));
    }
    case 'ping':
      return json(rpcResult(id, {}));
    case 'tools/list':
      return json(rpcResult(id, { tools: TOOLS }));
    case 'tools/call': {
      const name = String(params.name || '');
      const args = (params.arguments || {}) as Json;
      try {
        let result: unknown;
        if (name === 'preview_receive_bills') result = await toolPreview(deps, args);
        else if (name === 'commit_receive_bill') result = await toolCommit(deps, agent, args);
        else if (name === 'search_products') result = await toolSearchProducts(deps, args);
        else if (name === 'search_tiktok_skus') result = await toolSearchTiktok(deps, args);
        else return json(rpcError(id, -32602, `Unknown tool: ${name}`));
        return json(rpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(result, null, 1) }],
          structuredContent: result,
          isError: false,
        }));
      } catch (e) {
        // Tool-level failure: the model reads it and fixes the input / asks the user.
        const text = e instanceof ToolError ? e.message : `ผิดพลาด: ${(e as Error)?.message || e}`;
        return json(rpcResult(id, { content: [{ type: 'text', text }], isError: true }));
      }
    }
    default:
      return json(rpcError(id, -32601, `Method not found: ${msg.method}`));
  }
}
