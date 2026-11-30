-- 095_restore_backfill_tiktok_order_lines.sql
-- Incident 2026-11-30: backfill_tiktok_order_lines_if_empty was never created
-- on production (063 not applied), but import_tiktok_sale_order (076) calls it
-- on the re-import path. Every re-import of an existing TikTok order failed
-- (~113/hour), so tiktok_order_status stayed AWAITING_SHIPMENT since Aug 2026.
--
-- Creates ONLY the function + grants from 063. 063's import_tiktok_sale_order
-- body is older than 076's and is deliberately NOT re-run. Idempotent.

CREATE OR REPLACE FUNCTION public.backfill_tiktok_order_lines_if_empty(
  p_order_id bigint,
  p_items    jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status text;
  v_item   jsonb;
BEGIN
  SELECT status INTO v_status FROM sale_orders WHERE id = p_order_id;
  IF v_status IS DISTINCT FROM 'active' THEN RETURN; END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM sale_order_items WHERE sale_order_id = p_order_id LIMIT 1) THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    INSERT INTO sale_order_items (
      sale_order_id, product_id, product_name, quantity, unit_price,
      discount1_value, discount1_type, discount2_value, discount2_type,
      cost_price, tiktok_sku_id, seller_sku, sku_name, sku_image_url, tiktok_line_id
    )
    SELECT
      p_order_id, ids.pid, v_item->>'product_name',
      COALESCE((v_item->>'quantity')::integer, 0),
      COALESCE((v_item->>'unit_price')::numeric, 0),
      0, 'amount', 0, 'amount',
      p.cost_price,
      NULLIF(v_item->>'tiktok_sku_id', ''),
      NULLIF(v_item->>'seller_sku', ''),
      NULLIF(v_item->>'sku_name', ''),
      NULLIF(v_item->>'sku_image_url', ''),
      NULLIF(v_item->>'tiktok_line_id', '')
    FROM (SELECT NULLIF(v_item->>'product_id', '')::bigint AS pid) ids
    LEFT JOIN products p ON p.id = ids.pid;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.backfill_tiktok_order_lines_if_empty(bigint, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.backfill_tiktok_order_lines_if_empty(bigint, jsonb) TO service_role;
