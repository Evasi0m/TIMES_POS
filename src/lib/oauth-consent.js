// OAuth consent for AI clients (claude.ai, ChatGPT…) connecting to the
// TIMES POS MCP server through Supabase Auth's OAuth 2.1 server.
//
// Supabase sends the signed-in user to <site_url>/?authorization_id=… ; the
// app shows who is asking and what they get, then approves or denies. Pure
// helpers here (tested); the view is src/views/OAuthConsentView.jsx.

export const AUTHORIZATION_PARAM = 'authorization_id';

/** authorization_id from a location.search string, or null. */
export function readAuthorizationId(search) {
  const id = new URLSearchParams(search || '').get(AUTHORIZATION_PARAM);
  return id && /^[A-Za-z0-9._~-]{8,200}$/.test(id) ? id : null;
}

/** Host of a redirect URI for display ("claude.ai"), or the raw text. */
export function redirectHost(uri) {
  try {
    return new URL(uri).host || String(uri || '');
  } catch {
    return String(uri || '');
  }
}

/**
 * Only follow redirects Supabase returned that are https (or http on
 * localhost for desktop clients such as Claude Code's local callback).
 */
export function isSafeRedirect(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:') return true;
    return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Normalize getAuthorizationDetails() data for the view.
 * `alreadyConsented` — Supabase skips consent for a client the user already
 * approved: the details carry only redirect_url.
 */
export function summarizeAuthorization(data) {
  const d = data || {};
  if (!d.authorization_id && d.redirect_url) {
    return { alreadyConsented: true, redirectUrl: d.redirect_url };
  }
  const client = d.client || {};
  return {
    alreadyConsented: false,
    clientName: String(client.name || client.client_name || 'แอปที่ไม่ระบุชื่อ'),
    clientUri: client.uri || client.client_uri || null,
    redirectUri: d.redirect_uri || '',
    redirectHost: redirectHost(d.redirect_uri),
    scopes: String(d.scope || '').split(/\s+/).filter(Boolean),
    userEmail: d.user?.email || null,
  };
}

/** Remove ?authorization_id from the address bar (after approve/deny/cancel). */
export function urlWithoutAuthorization(href) {
  const u = new URL(href);
  u.searchParams.delete(AUTHORIZATION_PARAM);
  return u.pathname + (u.search ? u.search : '') + u.hash;
}
