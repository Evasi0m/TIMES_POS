-- 097_mcp_agent_tokens.sql
-- Access tokens for the TIMES POS MCP server (edge function times-pos-mcp),
-- so AI clients (Claude, ChatGPT, API agents) can receive supplier bills
-- without the browser.
--
-- A token stands in for ONE app user: the MCP server runs every write as
-- that user (request.jwt.claims sub = user_id), so the user's role and the
-- permission guards (086) decide what the agent may do — receive.create for
-- commit_receive_bill. Only the SHA-256 of a token is stored; the token
-- itself is shown once when it is made. Revoke = set revoked_at.
--
-- No API access: RLS on, no policies, privileges revoked. Only the edge
-- function (direct DB connection) and the SQL editor read it.
--
-- Also: receive_orders.created_via accepts 'mcp'.
-- Idempotent.

CREATE TABLE IF NOT EXISTS public.mcp_agent_tokens (
  id            bigserial PRIMARY KEY,
  label         text NOT NULL,
  token_hash    text NOT NULL UNIQUE,             -- hex sha256 of the token
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);
ALTER TABLE public.mcp_agent_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mcp_agent_tokens FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.mcp_agent_tokens_id_seq FROM anon, authenticated;

COMMENT ON TABLE public.mcp_agent_tokens IS
  'MCP server access tokens (sha256 only). Each token acts as user_id. Revoke with revoked_at = now().';

ALTER TABLE public.receive_orders
  DROP CONSTRAINT IF EXISTS receive_orders_created_via_check;
ALTER TABLE public.receive_orders
  ADD CONSTRAINT receive_orders_created_via_check
  CHECK (created_via = ANY (ARRAY['manual'::text, 'ai_cmg'::text, 'json_cmg'::text, 'mcp'::text]));
