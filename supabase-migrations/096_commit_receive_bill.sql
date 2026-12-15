-- 096_commit_receive_bill.sql
-- One server-side path for saving a supplier bill (รับเข้า ×10 today, the
-- MCP server next). Before this, BulkReceiveView ran four separate client
-- calls per bill: insert new products → create_stock_movement_with_items →
-- upsert_tiktok_inventory_mapping per row, with a client-side rollback that
-- deleted the new products if a later step failed. This does the database
-- part in ONE transaction, so a failure leaves nothing behind.
--
--   commit_receive_bill(p_bill jsonb) → jsonb
--
--   p_bill = {
--     "header": { …same keys as create_stock_movement_with_items' p_header… },
--     "lines": [
--       { "product_id": 123,                       -- existing product, or
--         "new_product": { "name": "EFR-…", "barcode": "4549…" | null,
--                          "retail_price": 7800 },  -- create it (stock 0)
--         "quantity": 5,
--         "unit_price": 3276.00,                   -- GROSS cost per unit
--         "bill_barcode": "4549…" | null,            -- barcode printed on the bill
--         "mapping": { "tiktok_sku_id": "…", "tiktok_product_id": "…",
--                      "seller_sku": "…", "tiktok_product_name": "…",
--                      "warehouse_id": "…", "image_url": "…" } | null }
--     ]
--   }
--
--   returns {
--     "receive_order": { …receive_orders row… },
--     "lines": [ { "index": 0, "product_id": 123, "product_name": "…",
--                  "created": false, "stock_after": 7,
--                  "mapping": "saved" | "failed" | "none",
--                  "mapping_error": "…" | null } ],
--     "created_product_ids": [ … ]
--   }
--
-- Rules (same as the client checks they replace):
--   • the bill's supplier_invoice_no must not already be on a non-voided
--     receive order;
--   • quantity > 0 and unit_price > 0 on every line;
--   • a bill never lists one product twice (two lines → same product = a
--     mis-match, refused, never summed);
--   • the server never guesses a match: every line names its product_id or
--     carries an explicit new_product (the reviewer decided);
--   • a new product needs a name and a retail price > 0; its name must not
--     already be a product (case-insensitive) and its barcode must not exist
--     in products or repeat inside the bill — otherwise it is the existing
--     product and must be matched, not duplicated. cost_price = unit_price;
--   • when the bill printed a barcode (bill_barcode) it must equal the
--     chosen product's barcode (existing product with a barcode, or the new
--     product's barcode). A mismatch means the line was matched to the wrong
--     product — refused. Existing products without a barcode are not checked;
--   • free lines at 0.00 (packaging / gifts such as the CASIO ECO WATCH BOX)
--     are refused by the unit_price > 0 rule; the client drops them first.
--   • a TikTok mapping that fails does NOT undo the receive (the stock really
--     arrived): it runs in its own sub-transaction and is reported per line.
--
-- The TikTok stock mirror (edge function tiktok-inventory-update) stays a
-- separate call after this returns — it talks to TikTok, not the database.
--
-- Guarded by 'receive.create'. Idempotent.

CREATE OR REPLACE FUNCTION public.commit_receive_bill(p_bill jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_header      jsonb := p_bill -> 'header';
  v_lines       jsonb := p_bill -> 'lines';
  v_line        jsonb;
  v_idx         int;
  v_n           int;
  v_inv         text;
  v_dup_id      bigint;
  v_pid         bigint;
  v_name        text;
  v_barcode     text;
  v_retail      numeric;
  v_qty         int;
  v_price       numeric;
  v_new_by_name jsonb := '{}'::jsonb;   -- trimmed name → new product id
  v_barcodes    text[] := ARRAY[]::text[];
  v_pids        bigint[] := ARRAY[]::bigint[];
  v_created     bigint[] := ARRAY[]::bigint[];
  v_is_new      boolean[] := ARRAY[]::boolean[];
  v_items       jsonb := '[]'::jsonb;
  v_head        jsonb;
  v_out_lines   jsonb := '[]'::jsonb;
  v_map         jsonb;
  v_map_state   text;
  v_map_err     text;
  v_prod        public.products%ROWTYPE;
  v_bill_bc     text;
  v_existing    text;
BEGIN
  -- A signed-in user is required (create_stock_movement_with_items refuses
  -- anonymous / service-role calls too); edge functions call with the user's JWT.
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: must be a logged-in user' USING ERRCODE = '28000';
  END IF;
  IF jsonb_typeof(v_header) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'p_bill.header ต้องเป็น object' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(v_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(v_lines) = 0 THEN
    RAISE EXCEPTION 'ไม่มีรายการในบิลนี้' USING ERRCODE = '22023';
  END IF;
  v_n := jsonb_array_length(v_lines);

  -- ── 1. duplicate invoice ────────────────────────────────────────────
  v_inv := NULLIF(trim(v_header ->> 'supplier_invoice_no'), '');
  IF v_inv IS NOT NULL THEN
    SELECT id INTO v_dup_id
      FROM public.receive_orders
     WHERE supplier_invoice_no = v_inv AND voided_at IS NULL
     ORDER BY receive_date DESC
     LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'เลขบิล % ถูกใช้แล้ว (รับเข้า #%) — ไม่สามารถบันทึกซ้ำได้', v_inv, v_dup_id
        USING ERRCODE = '23505';
    END IF;
  END IF;

  -- ── 2. validate lines, create new products ──────────────────────────
  FOR v_idx IN 0 .. v_n - 1 LOOP
    v_line  := v_lines -> v_idx;
    v_qty   := COALESCE(NULLIF(v_line ->> 'quantity', '')::numeric, 0)::int;
    v_price := round(COALESCE(NULLIF(v_line ->> 'unit_price', '')::numeric, 0), 2);
    v_pid   := NULLIF(v_line ->> 'product_id', '')::bigint;
    v_bill_bc := NULLIF(regexp_replace(COALESCE(v_line ->> 'bill_barcode', ''), '\D', '', 'g'), '');

    IF v_pid IS NULL AND jsonb_typeof(v_line -> 'new_product') = 'object' THEN
      v_name    := NULLIF(trim(v_line -> 'new_product' ->> 'name'), '');
      v_barcode := NULLIF(trim(v_line -> 'new_product' ->> 'barcode'), '');
      v_retail  := COALESCE(NULLIF(v_line -> 'new_product' ->> 'retail_price', '')::numeric, 0);
      IF v_name IS NULL THEN
        RAISE EXCEPTION 'แถว %: สินค้าใหม่ต้องมีชื่อรุ่น', v_idx + 1 USING ERRCODE = '22023';
      END IF;
    ELSE
      v_name := NULL;
    END IF;

    IF v_qty <= 0 OR v_price <= 0 THEN
      RAISE EXCEPTION 'รายการ "%" มี ทุน/จำนวน เป็น 0 — กรอกให้ครบก่อนบันทึก',
        COALESCE(v_name, v_line ->> 'product_name', (v_idx + 1)::text) USING ERRCODE = '22023';
    END IF;

    IF v_pid IS NOT NULL THEN
      SELECT * INTO v_prod FROM public.products WHERE id = v_pid;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'แถว %: ไม่พบสินค้า id %', v_idx + 1, v_pid USING ERRCODE = '22023';
      END IF;
      IF v_bill_bc IS NOT NULL AND NULLIF(trim(v_prod.barcode), '') IS NOT NULL
         AND trim(v_prod.barcode) <> v_bill_bc THEN
        RAISE EXCEPTION 'บิลพิมพ์บาร์โค้ด % แต่จับคู่กับ "%" (บาร์โค้ด %) — จับคู่ผิดรุ่น แก้ก่อนบันทึก',
          v_bill_bc, v_prod.name, trim(v_prod.barcode) USING ERRCODE = '22023';
      END IF;
      v_is_new := v_is_new || false;
    ELSIF v_name IS NOT NULL THEN
      IF v_new_by_name ? v_name THEN
        -- Same new model twice in one bill → reuse the product just made.
        v_pid := (v_new_by_name ->> v_name)::bigint;
      ELSE
        IF v_retail <= 0 THEN
          RAISE EXCEPTION 'สินค้าใหม่ "%" ต้องมีราคาป้ายมากกว่า 0', v_name USING ERRCODE = '22023';
        END IF;
        SELECT name INTO v_existing FROM public.products
         WHERE upper(trim(name)) = upper(v_name) LIMIT 1;
        IF FOUND THEN
          RAISE EXCEPTION 'มีสินค้า "%" ในระบบแล้ว — จับคู่กับสินค้าเดิม ไม่ต้องสร้างใหม่', v_existing
            USING ERRCODE = '23505';
        END IF;
        IF v_bill_bc IS NOT NULL AND v_barcode IS DISTINCT FROM v_bill_bc THEN
          RAISE EXCEPTION 'สินค้าใหม่ "%": บาร์โค้ด % ไม่ตรงกับบิล (%) — แก้ให้ตรงก่อนบันทึก',
            v_name, COALESCE(v_barcode, '(ว่าง)'), v_bill_bc USING ERRCODE = '22023';
        END IF;
        IF v_barcode IS NOT NULL THEN
          IF v_barcode = ANY (v_barcodes) THEN
            RAISE EXCEPTION 'บาร์โค้ด "%" ซ้ำกับรายการอื่นในบิลนี้ — แก้รายการ "%" ก่อน', v_barcode, v_name
              USING ERRCODE = '23505';
          END IF;
          IF EXISTS (SELECT 1 FROM public.products WHERE barcode = v_barcode) THEN
            RAISE EXCEPTION 'บาร์โค้ด "%" มีในระบบอยู่แล้ว — กลับไปแก้รายการ "%" ก่อน', v_barcode, v_name
              USING ERRCODE = '23505';
          END IF;
          v_barcodes := v_barcodes || v_barcode;
        END IF;
        INSERT INTO public.products (name, barcode, cost_price, retail_price, current_stock)
        VALUES (v_name, v_barcode, v_price, v_retail, 0)
        RETURNING id INTO v_pid;
        v_new_by_name := v_new_by_name || jsonb_build_object(v_name, v_pid);
        v_created := v_created || v_pid;
      END IF;
      SELECT * INTO v_prod FROM public.products WHERE id = v_pid;
      v_is_new := v_is_new || true;
    ELSE
      RAISE EXCEPTION 'แถว %: ต้องมี product_id หรือ new_product', v_idx + 1 USING ERRCODE = '22023';
    END IF;

    IF v_pid = ANY (v_pids) THEN
      RAISE EXCEPTION 'สินค้า "%" ถูกจับคู่ซ้ำ 2 แถวในบิลนี้ — ในบิลหนึ่งใบไม่มีรุ่นซ้ำ ให้แก้แถวที่จับคู่ผิดเป็นรุ่นที่ถูก',
        v_prod.name USING ERRCODE = '22023';
    END IF;
    v_pids := v_pids || v_pid;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'product_id', v_pid,
      'product_name', v_prod.name,
      'quantity', v_qty,
      'unit', COALESCE(NULLIF(v_line ->> 'unit', ''), 'เรือน'),
      'unit_price', v_price,
      'discount1_value', 0, 'discount1_type', NULL,
      'discount2_value', 0, 'discount2_type', NULL
    ));
  END LOOP;

  -- ── 3. receive order + stock (existing guarded RPC) ─────────────────
  v_head := public.create_stock_movement_with_items('receive', v_header, v_items);

  -- ── 4. TikTok mappings, each in its own sub-transaction ─────────────
  FOR v_idx IN 0 .. v_n - 1 LOOP
    v_line := v_lines -> v_idx;
    v_pid  := v_pids[v_idx + 1];
    v_map  := v_line -> 'mapping';
    v_map_state := 'none';
    v_map_err := NULL;

    IF jsonb_typeof(v_map) = 'object' AND NULLIF(trim(v_map ->> 'tiktok_sku_id'), '') IS NOT NULL THEN
      BEGIN
        PERFORM public.upsert_tiktok_inventory_mapping(
          p_tiktok_sku_id       => v_map ->> 'tiktok_sku_id',
          p_product_id          => v_pid,
          p_tiktok_product_id   => NULLIF(v_map ->> 'tiktok_product_id', ''),
          p_seller_sku          => NULLIF(v_map ->> 'seller_sku', ''),
          p_tiktok_product_name => NULLIF(v_map ->> 'tiktok_product_name', ''),
          p_warehouse_id        => NULLIF(v_map ->> 'warehouse_id', ''),
          p_image_url           => NULLIF(v_map ->> 'image_url', '')
        );
        v_map_state := 'saved';
      EXCEPTION WHEN OTHERS THEN
        v_map_state := 'failed';
        v_map_err := SQLERRM;
      END;
    END IF;

    SELECT * INTO v_prod FROM public.products WHERE id = v_pid;
    v_out_lines := v_out_lines || jsonb_build_array(jsonb_build_object(
      'index', v_idx,
      'product_id', v_pid,
      'product_name', v_prod.name,
      'created', v_is_new[v_idx + 1],
      'stock_after', COALESCE(v_prod.current_stock, 0),
      'mapping', v_map_state,
      'mapping_error', v_map_err
    ));
  END LOOP;

  RETURN jsonb_build_object(
    'receive_order', v_head,
    'lines', v_out_lines,
    'created_product_ids', to_jsonb(v_created)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.commit_receive_bill(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.commit_receive_bill(jsonb) TO authenticated, service_role;

INSERT INTO public.rpc_perm_guards (fn_name, perm, arg_name, arg_perms) VALUES
  ('commit_receive_bill', 'receive.create', NULL, NULL)
ON CONFLICT (fn_name) DO UPDATE SET
  perm = EXCLUDED.perm, arg_name = EXCLUDED.arg_name, arg_perms = EXCLUDED.arg_perms;

SELECT public.apply_perm_guard('commit_receive_bill');

NOTIFY pgrst, 'reload schema';
