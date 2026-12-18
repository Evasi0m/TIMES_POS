// TIMES POS MCP server — edge function entry. Wires handler.ts to:
//   • Postgres (SUPABASE_DB_URL) for lookups and for commit_receive_bill,
//     which runs inside a transaction as the token's user
//     (request.jwt.claims.sub), so permission guards apply to that user;
//   • the existing TikTok edge functions (service-role call) for SKU search
//     and the stock mirror.
// Deploy with verify_jwt = false: callers authenticate with an MCP token
// (table mcp_agent_tokens), not a Supabase JWT.

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import postgres from 'npm:postgres@3.4.5';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';
import { handleRequest, type Deps } from './handler.ts';
import type { MappingRef, ProductRef } from '../_shared/receive-bill-core.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
// The TikTok functions check permissions with the caller's JWT (has_perm via
// PostgREST). SUPABASE_SERVICE_ROLE_KEY is the new sb_secret_ key, not a JWT,
// so calls to them use the legacy service_role JWT kept in this secret.
const SERVICE_JWT = Deno.env.get('MCP_SERVICE_JWT') || SERVICE_ROLE;
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2, idle_timeout: 20 });

const AUTH_ISSUER = `${SUPABASE_URL}/auth/v1`;
const JWKS = createRemoteJWKSet(new URL(`${AUTH_ISSUER}/.well-known/jwks.json`));
const clientNames = new Map<string, string>();

/** Display name of an OAuth client (e.g. "Claude"), cached per isolate. */
async function oauthClientName(clientId: string): Promise<string> {
  if (clientNames.has(clientId)) return clientNames.get(clientId)!;
  let name = clientId.slice(0, 8);
  try {
    const res = await fetch(`${AUTH_ISSUER}/admin/oauth/clients/${encodeURIComponent(clientId)}`, {
      headers: { Authorization: `Bearer ${SERVICE_ROLE}`, apikey: SERVICE_ROLE },
    });
    if (res.ok) {
      const c = await res.json();
      name = String(c?.client_name || c?.name || name).slice(0, 40);
    }
  } catch { /* keep the id prefix */ }
  clientNames.set(clientId, name);
  return name;
}

let catalogCache: { at: number; skus: Record<string, unknown>[] } | null = null;

const PRODUCT_COLS = sql`id::int AS id, name, barcode, retail_price::float AS retail_price, current_stock`;

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function callFunction(name: string, body: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${SERVICE_JWT}`, apikey: SERVICE_JWT, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.ok === false) throw new Error(String(data?.error || `${name} HTTP ${res.status}`));
  return data;
}

const deps: Deps = {
  config: {
    resourceUrl: `${SUPABASE_URL}/functions/v1/times-pos-mcp`,
    authorizationServer: AUTH_ISSUER,
  },
  sha256,
  now: () => new Date(),

  async authenticate(token) {
    if (!token.startsWith('tpm_')) {
      // Supabase OAuth access token (ES256, JWKS). Only tokens issued to an
      // OAuth client (client_id claim) — not the app's own login sessions.
      const { payload } = await jwtVerify(token, JWKS, { issuer: AUTH_ISSUER, audience: 'authenticated' });
      const clientId = typeof payload.client_id === 'string' ? payload.client_id : '';
      if (!clientId || typeof payload.sub !== 'string' || payload.role !== 'authenticated') return null;
      return { tokenId: 0, userId: payload.sub, label: `oauth:${await oauthClientName(clientId)}` };
    }
    const hash = await sha256(token);
    const rows = await sql`
      UPDATE public.mcp_agent_tokens SET last_used_at = now()
       WHERE token_hash = ${hash} AND revoked_at IS NULL
      RETURNING id::int AS id, user_id::text AS user_id, label`;
    return rows[0] ? { tokenId: rows[0].id, userId: rows[0].user_id, label: rows[0].label } : null;
  },

  productsByBarcodes: async (barcodes) =>
    (await sql`SELECT ${PRODUCT_COLS} FROM public.products WHERE barcode = ANY(${sql.array(barcodes)}::text[])`) as unknown as ProductRef[],

  productsByNameKeys: async (keys) =>
    (await sql`SELECT ${PRODUCT_COLS} FROM public.products WHERE upper(trim(name)) = ANY(${sql.array(keys)}::text[])`) as unknown as ProductRef[],

  productsByIds: async (ids) =>
    (await sql`SELECT ${PRODUCT_COLS} FROM public.products WHERE id = ANY(${sql.array(ids)}::bigint[])`) as unknown as ProductRef[],

  productsByPrefix: async (prefix, limit) =>
    (await sql`SELECT ${PRODUCT_COLS} FROM public.products
                WHERE name ILIKE ${prefix.replace(/[%_\\]/g, '\\$&') + '%'}
                ORDER BY name LIMIT ${limit}`) as unknown as ProductRef[],

  searchProducts: async (query, limit) => {
    const like = '%' + query.replace(/[%_\\]/g, '\\$&') + '%';
    const bc = query.replace(/\D/g, '');
    return (await sql`SELECT ${PRODUCT_COLS} FROM public.products
                       WHERE name ILIKE ${like} OR (${bc} <> '' AND barcode = ${bc})
                       ORDER BY name LIMIT ${limit}`) as unknown as ProductRef[];
  },

  mappingsForProducts: async (ids) =>
    (await sql`SELECT product_id::int AS product_id, tiktok_sku_id, tiktok_product_id, seller_sku,
                      tiktok_product_name, warehouse_id
                 FROM public.tiktok_product_mappings
                WHERE product_id = ANY(${sql.array(ids)}::bigint[]) AND COALESCE(sync_enabled, true)
                ORDER BY updated_at DESC NULLS LAST`) as unknown as MappingRef[],

  async findActiveInvoice(invoiceNo) {
    const rows = await sql`SELECT id::int AS id, receive_date::text AS date FROM public.receive_orders
                            WHERE supplier_invoice_no = ${invoiceNo} AND voided_at IS NULL
                            ORDER BY receive_date DESC LIMIT 1`;
    return rows[0] ? { id: rows[0].id, date: rows[0].date } : null;
  },

  async cmgSupplier() {
    const rows = await sql`SELECT id::int AS id, business_name, tax_id FROM public.suppliers
                            WHERE business_name ILIKE '%เซ็นทรัลเทรดดิ้ง%' AND is_active
                            ORDER BY id LIMIT 1`;
    return (rows[0] as { id: number; business_name: string; tax_id: string }) || null;
  },

  commitAsUser: (userId, payload) =>
    sql.begin(async (tx) => {
      await tx`SELECT set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: 'authenticated' })}, true)`;
      // ::text first: with a bare ::jsonb cast postgres.js infers a jsonb
      // parameter and JSON-encodes our string again, so the RPC received a
      // JSON string scalar ("p_bill.header ต้องเป็น object"). As text, Postgres
      // parses it once.
      const [row] = await tx`SELECT public.commit_receive_bill(${JSON.stringify(payload)}::text::jsonb) AS r`;
      return row.r;
    }) as ReturnType<Deps['commitAsUser']>,

  // tiktok-products-search returns catalog pages, not query matches (the app
  // filters locally too), so load the whole catalog once and let the handler
  // filter. Cached per isolate for 5 minutes.
  async searchTiktokSkus() {
    if (!catalogCache || Date.now() - catalogCache.at > 5 * 60_000) {
      const data = await callFunction('tiktok-products-search', { query: '', page_size: 50, max_pages: 20 });
      catalogCache = { at: Date.now(), skus: (data.skus as Record<string, unknown>[]) || [] };
    }
    return catalogCache.skus;
  },

  backfillTiktokImages: (productIds) =>
    callFunction('tiktok-product-image-backfill', {
      product_ids: productIds, limit: Math.min(Math.max(productIds.length, 1), 200),
    }),

  async mirrorToTiktok(items) {
    const results: Record<string, unknown>[] = [];
    for (let i = 0; i < items.length; i += 30) {
      const data = await callFunction('tiktok-inventory-update', { items: items.slice(i, i + 30) });
      results.push(...((data.results as Record<string, unknown>[]) || []));
    }
    return results;
  },
};

Deno.serve((req) => handleRequest(req, deps));
