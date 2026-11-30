-- 094_bigseller_no_retry_errcode.sql
-- Incident 2026-11-30: CPU 94%, ~60 errors/min "มีการ export ช่วงนี้ไปแล้ว".
--
-- bigseller_record_batch / bigseller_record_catchup raised their "already
-- exported" conflict with SQLSTATE 40001 (serialization_failure). PostgREST
-- treats 40001 as a transient error and retries the whole transaction
-- automatically, forever, so ONE stale request from a client turned into an
-- endless server-side loop (about once per second) that never reached the
-- client and never stopped.
--
-- Use 55000 (object_not_in_prerequisite_state) instead: a normal error the
-- client gets back at once. Patches the bodies in place (wrapper __impl from
-- 086) so nothing else changes. Idempotent.

DO $$
DECLARE
  r   record;
  n   int := 0;
BEGIN
  FOR r IN
    SELECT p.oid FROM pg_proc p
      JOIN pg_namespace ns ON ns.oid = p.pronamespace
     WHERE ns.nspname = 'public'
       AND p.proname IN ('bigseller_record_batch', 'bigseller_record_batch__impl',
                         'bigseller_record_catchup', 'bigseller_record_catchup__impl')
       AND p.prosrc LIKE '%ERRCODE = ''40001''%'
  LOOP
    EXECUTE replace(pg_get_functiondef(r.oid), 'ERRCODE = ''40001''', 'ERRCODE = ''55000''');
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'patched % function(s)', n;
END $$;
