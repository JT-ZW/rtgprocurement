-- Supabase security advisor hardening.
-- SECURITY DEFINER is intentional for the workflow RPCs, but these functions
-- must never be callable by an anonymous client. The functions themselves
-- perform the authenticated-user/admin checks; the grants below add a second
-- database privilege boundary.

REVOKE EXECUTE ON FUNCTION public.add_supplier_custom_document_baas(TEXT,TEXT,TEXT,TEXT,BIGINT,TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_admin_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_admin_role() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_supplier_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_supplier_document_baas(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_supplier_document_requirements_baas(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_admin_role(TEXT[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_procurement_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.replace_supplier_document_baas(TEXT,TEXT,TEXT,INTEGER,TEXT,DATE) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.review_profile_change_baas(UUID,TEXT,TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.review_supplier_baas(UUID,public.supplier_status,TEXT,TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.submit_supplier_application_baas(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.supplier_requirements_complete_baas(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.suspend_supplier_baas(UUID,TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.unsuspend_supplier_baas(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.update_supplier_profile_baas(JSONB) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.upload_admin_evidence_baas(UUID,TEXT,TEXT,TEXT,INTEGER,TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_document_baas(UUID,public.verification_status,TEXT,DATE) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.run_document_compliance_job_baas() FROM PUBLIC, anon, authenticated;

-- These legacy booking/trigger helpers are not part of the supplier portal.
-- Do not expose them through PostgREST until a separately authenticated
-- booking surface is introduced.
DO $$
DECLARE
  fn RECORD;
BEGIN
  -- Booking functions exist in more than one deployment with different
  -- overloads. Resolve every current signature from pg_proc instead of
  -- hard-coding an overload that may not exist in this project.
  FOR fn IN
    SELECT n.nspname AS schema_name, p.oid::regprocedure AS signature
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('create_booking_with_addons', 'update_booking_with_addons', 'handle_booking_related_entities', 'notify_new_message_baas')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn.signature);
  END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION public.add_supplier_custom_document_baas(TEXT,TEXT,TEXT,TEXT,BIGINT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_admin_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_admin_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_supplier_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_supplier_document_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_supplier_document_requirements_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_admin_role(TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_procurement_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.replace_supplier_document_baas(TEXT,TEXT,TEXT,INTEGER,TEXT,DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_profile_change_baas(UUID,TEXT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_supplier_baas(UUID,public.supplier_status,TEXT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_supplier_application_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_requirements_complete_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.suspend_supplier_baas(UUID,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unsuspend_supplier_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_supplier_profile_baas(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upload_admin_evidence_baas(UUID,TEXT,TEXT,TEXT,INTEGER,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_document_baas(UUID,public.verification_status,TEXT,DATE) TO authenticated;
