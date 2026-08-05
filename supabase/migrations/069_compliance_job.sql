-- Deterministic compliance job used by pg_cron or the admin "run now" action.
BEGIN;

CREATE OR REPLACE FUNCTION public.run_document_compliance_job_baas()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  suspended_count integer;
BEGIN
  UPDATE public.suppliers AS s
  SET status = 'SUSPENDED',
      suspended_at = COALESCE(s.suspended_at, NOW()),
      suspension_triggered_by = 'SYSTEM',
      suspension_reason = 'One or more verified compliance documents have expired.'
  WHERE s.status IN ('APPROVED', 'COMPLIANCE_REQUIRED')
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.supplier_id = s.id
        AND d.is_archived = FALSE
        AND d.verification_status = 'VERIFIED'
        AND d.expiry_date IS NOT NULL
        AND d.expiry_date < CURRENT_DATE
    );

  GET DIAGNOSTICS suspended_count = ROW_COUNT;
  RETURN jsonb_build_object('suspended_suppliers', suspended_count, 'checked_at', NOW());
END;
$$;

REVOKE ALL ON FUNCTION public.run_document_compliance_job_baas() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.run_document_compliance_job_baas() TO service_role;

-- Supabase projects with pg_cron enabled run the same function every morning
-- at 06:00 UTC (08:00 CAT). Projects without the extension can use the admin
-- "Run compliance check" action or enable pg_cron later without changing code.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    EXECUTE 'SELECT cron.schedule(''rtg-document-compliance-daily'', ''0 6 * * *'', ''SELECT public.run_document_compliance_job_baas();'')';
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron is not available; use the admin compliance check action or configure the schedule in Supabase.';
END $$;

COMMIT;
