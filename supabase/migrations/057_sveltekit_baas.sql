-- SvelteKit + Supabase BaaS cutover
-- Run after the existing procurement migrations (001 through 056).
-- This migration keeps all existing data and adds Supabase Auth ownership,
-- RLS policies, Storage policies, and audited workflow RPCs.

BEGIN;

ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_suppliers_auth_user_id ON public.suppliers(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_users_auth_user_id ON public.admin_users(auth_user_id);

CREATE OR REPLACE FUNCTION public.current_supplier_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.suppliers WHERE auth_user_id = auth.uid() LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.current_admin_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.admin_users
  WHERE auth_user_id = auth.uid() AND is_active = TRUE
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_procurement_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE auth_user_id = auth.uid() AND is_active = TRUE
  )
$$;

REVOKE ALL ON FUNCTION public.current_supplier_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_admin_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_procurement_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_supplier_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_admin_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_procurement_admin() TO authenticated;

-- Core records
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_key_persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_trade_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_application_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_expiry_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_suspension_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "baas_admin_suppliers_all" ON public.suppliers;
CREATE POLICY "baas_admin_suppliers_all" ON public.suppliers FOR ALL TO authenticated
  USING (public.is_procurement_admin()) WITH CHECK (public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_vendor_supplier_select" ON public.suppliers;
CREATE POLICY "baas_vendor_supplier_select" ON public.suppliers FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());
DROP POLICY IF EXISTS "baas_vendor_supplier_update" ON public.suppliers;
CREATE POLICY "baas_vendor_supplier_update" ON public.suppliers FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid() AND status IN ('INCOMPLETE','NEED_MORE_INFO'))
  WITH CHECK (auth_user_id = auth.uid() AND status IN ('INCOMPLETE','NEED_MORE_INFO'));

-- Vendors may only change profile columns, never review or ownership columns.
REVOKE UPDATE ON public.suppliers FROM authenticated;
GRANT UPDATE (
  company_name, registration_number, tax_id, years_in_business, website,
  employee_count, business_size, contact_person_name, contact_person_title,
  phone, street_address, city, state_province, postal_code, country, updated_at
) ON public.suppliers TO authenticated;
GRANT SELECT ON public.suppliers TO authenticated;

DROP POLICY IF EXISTS "baas_admin_documents_all" ON public.documents;
CREATE POLICY "baas_admin_documents_all" ON public.documents FOR ALL TO authenticated
  USING (public.is_procurement_admin()) WITH CHECK (public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_vendor_documents_select" ON public.documents;
CREATE POLICY "baas_vendor_documents_select" ON public.documents FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id());
DROP POLICY IF EXISTS "baas_vendor_documents_insert" ON public.documents;
CREATE POLICY "baas_vendor_documents_insert" ON public.documents FOR INSERT TO authenticated
  WITH CHECK (supplier_id = public.current_supplier_id());
DROP POLICY IF EXISTS "baas_vendor_documents_update" ON public.documents;
CREATE POLICY "baas_vendor_documents_update" ON public.documents FOR UPDATE TO authenticated
  USING (supplier_id = public.current_supplier_id())
  WITH CHECK (supplier_id = public.current_supplier_id());
DROP POLICY IF EXISTS "baas_vendor_documents_delete" ON public.documents;
CREATE POLICY "baas_vendor_documents_delete" ON public.documents FOR DELETE TO authenticated
  USING (supplier_id = public.current_supplier_id() AND verification_status IN ('PENDING','REJECTED'));

REVOKE INSERT, UPDATE ON public.documents FROM authenticated;
GRANT INSERT (
  supplier_id, document_type, s3_key, file_name, file_size, content_type,
  expiry_date, uploaded_by
) ON public.documents TO authenticated;
GRANT UPDATE (s3_key, file_name, file_size, content_type, expiry_date, is_archived, archived_at)
  ON public.documents TO authenticated;
GRANT SELECT, DELETE ON public.documents TO authenticated;

DROP POLICY IF EXISTS "baas_admin_profiles_select" ON public.admin_users;
CREATE POLICY "baas_admin_profiles_select" ON public.admin_users FOR SELECT TO authenticated
  USING (public.is_procurement_admin());
GRANT SELECT ON public.admin_users TO authenticated;

-- Reusable policies for supplier-owned supporting tables.
DROP POLICY IF EXISTS "baas_categories_select" ON public.supplier_categories;
CREATE POLICY "baas_categories_select" ON public.supplier_categories FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_people_select" ON public.supplier_key_persons;
CREATE POLICY "baas_people_select" ON public.supplier_key_persons FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_references_select" ON public.supplier_trade_references;
CREATE POLICY "baas_references_select" ON public.supplier_trade_references FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_farmer_form_select" ON public.farmer_application_forms;
CREATE POLICY "baas_farmer_form_select" ON public.farmer_application_forms FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
GRANT SELECT ON public.supplier_categories, public.supplier_key_persons,
  public.supplier_trade_references, public.farmer_application_forms TO authenticated;

DROP POLICY IF EXISTS "baas_status_history_select" ON public.supplier_status_history;
CREATE POLICY "baas_status_history_select" ON public.supplier_status_history FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_document_history_select" ON public.document_status_history;
CREATE POLICY "baas_document_history_select" ON public.document_status_history FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_activity_select" ON public.supplier_activity_log;
CREATE POLICY "baas_activity_select" ON public.supplier_activity_log FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_expiry_alert_select" ON public.document_expiry_alerts;
CREATE POLICY "baas_expiry_alert_select" ON public.document_expiry_alerts FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_suspension_history_select" ON public.supplier_suspension_history;
CREATE POLICY "baas_suspension_history_select" ON public.supplier_suspension_history FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
GRANT SELECT ON public.supplier_status_history, public.document_status_history,
  public.supplier_activity_log, public.document_expiry_alerts,
  public.supplier_suspension_history TO authenticated;

DROP POLICY IF EXISTS "Vendors can view own profile change requests" ON public.profile_change_requests;
DROP POLICY IF EXISTS "baas_profile_changes_select" ON public.profile_change_requests;
CREATE POLICY "baas_profile_changes_select" ON public.profile_change_requests FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_profile_changes_insert" ON public.profile_change_requests;
CREATE POLICY "baas_profile_changes_insert" ON public.profile_change_requests FOR INSERT TO authenticated
  WITH CHECK (supplier_id = public.current_supplier_id() AND status = 'PENDING');
GRANT SELECT, INSERT ON public.profile_change_requests TO authenticated;

-- Messaging
DROP POLICY IF EXISTS "baas_threads_select" ON public.message_threads;
CREATE POLICY "baas_threads_select" ON public.message_threads FOR SELECT TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_threads_insert" ON public.message_threads;
CREATE POLICY "baas_threads_insert" ON public.message_threads FOR INSERT TO authenticated
  WITH CHECK (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_threads_update" ON public.message_threads;
CREATE POLICY "baas_threads_update" ON public.message_threads FOR UPDATE TO authenticated
  USING (supplier_id = public.current_supplier_id() OR public.is_procurement_admin())
  WITH CHECK (supplier_id = public.current_supplier_id() OR public.is_procurement_admin());
DROP POLICY IF EXISTS "baas_messages_select" ON public.messages;
CREATE POLICY "baas_messages_select" ON public.messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.message_threads t
    WHERE t.id = messages.thread_id
      AND (t.supplier_id = public.current_supplier_id() OR public.is_procurement_admin())
  ));
DROP POLICY IF EXISTS "baas_messages_insert" ON public.messages;
CREATE POLICY "baas_messages_insert" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    (sender_type = 'vendor' AND sender_id = public.current_supplier_id()
      AND EXISTS (SELECT 1 FROM public.message_threads t WHERE t.id = thread_id AND t.supplier_id = public.current_supplier_id()))
    OR
    (sender_type = 'admin' AND sender_id = public.current_admin_id() AND public.is_procurement_admin())
  );
GRANT SELECT, INSERT, UPDATE ON public.message_threads TO authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;

DROP POLICY IF EXISTS "baas_notifications_select" ON public.notifications;
CREATE POLICY "baas_notifications_select" ON public.notifications FOR SELECT TO authenticated
  USING (
    (recipient_type IN ('vendor','supplier') AND recipient_id = public.current_supplier_id())
    OR (recipient_type = 'admin' AND recipient_id = public.current_admin_id())
  );
DROP POLICY IF EXISTS "baas_notifications_update" ON public.notifications;
CREATE POLICY "baas_notifications_update" ON public.notifications FOR UPDATE TO authenticated
  USING (
    (recipient_type IN ('vendor','supplier') AND recipient_id = public.current_supplier_id())
    OR (recipient_type = 'admin' AND recipient_id = public.current_admin_id())
  );
GRANT SELECT, UPDATE ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "baas_audit_admin_select" ON public.audit_logs;
CREATE POLICY "baas_audit_admin_select" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_procurement_admin());
GRANT SELECT ON public.audit_logs TO authenticated;

-- Private Supabase Storage bucket. Existing S3 files can be copied into the same
-- supplier-id/document-type path convention before the FastAPI service is retired.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'supplier-documents', 'supplier-documents', FALSE, 20971520,
  ARRAY['application/pdf','image/jpeg','image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "baas_storage_select" ON storage.objects;
CREATE POLICY "baas_storage_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'supplier-documents'
    AND (
      (storage.foldername(name))[1] = public.current_supplier_id()::TEXT
      OR public.is_procurement_admin()
    )
  );
DROP POLICY IF EXISTS "baas_storage_insert" ON storage.objects;
CREATE POLICY "baas_storage_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'supplier-documents'
    AND (storage.foldername(name))[1] = public.current_supplier_id()::TEXT
  );
DROP POLICY IF EXISTS "baas_storage_update" ON storage.objects;
CREATE POLICY "baas_storage_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'supplier-documents' AND (storage.foldername(name))[1] = public.current_supplier_id()::TEXT)
  WITH CHECK (bucket_id = 'supplier-documents' AND (storage.foldername(name))[1] = public.current_supplier_id()::TEXT);
DROP POLICY IF EXISTS "baas_storage_delete" ON storage.objects;
CREATE POLICY "baas_storage_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'supplier-documents' AND (storage.foldername(name))[1] = public.current_supplier_id()::TEXT);

-- Audited workflow functions replace privileged FastAPI endpoints.
CREATE OR REPLACE FUNCTION public.review_supplier_baas(
  p_supplier_id UUID,
  p_decision supplier_status,
  p_notes TEXT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin admin_users%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF p_decision NOT IN ('UNDER_REVIEW','APPROVED','REJECTED','NEED_MORE_INFO') THEN
    RAISE EXCEPTION 'Invalid review decision';
  END IF;
  IF p_decision = 'APPROVED' AND EXISTS (
    SELECT 1 FROM documents WHERE supplier_id = p_supplier_id AND is_archived = FALSE AND verification_status <> 'VERIFIED'
  ) THEN RAISE EXCEPTION 'All active documents must be verified before approval'; END IF;

  UPDATE suppliers SET
    status = p_decision,
    admin_notes = p_notes,
    rejection_reason = CASE WHEN p_decision = 'REJECTED' THEN p_reason ELSE NULL END,
    info_request_message = CASE WHEN p_decision = 'NEED_MORE_INFO' THEN p_reason ELSE NULL END,
    reviewed_at = CASE WHEN p_decision IN ('APPROVED','REJECTED') THEN NOW() ELSE reviewed_at END,
    reviewed_by = v_admin.id,
    updated_at = NOW()
  WHERE id = p_supplier_id;

  INSERT INTO audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'SUPPLIER_' || p_decision::TEXT, 'supplier', p_supplier_id,
    jsonb_build_object('notes',p_notes,'reason',p_reason));
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_document_baas(
  p_document_id UUID,
  p_decision verification_status,
  p_comments TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin admin_users%ROWTYPE;
  v_supplier_id UUID;
BEGIN
  SELECT * INTO v_admin FROM admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF p_decision NOT IN ('VERIFIED','REJECTED') THEN RAISE EXCEPTION 'Invalid verification decision'; END IF;
  UPDATE documents SET verification_status = p_decision, verification_comments = p_comments,
    verified_at = CASE WHEN p_decision = 'VERIFIED' THEN NOW() ELSE NULL END,
    verified_by = v_admin.id
  WHERE id = p_document_id RETURNING supplier_id INTO v_supplier_id;
  INSERT INTO audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'DOCUMENT_' || p_decision::TEXT, 'document', p_document_id,
    jsonb_build_object('supplier_id',v_supplier_id,'comments',p_comments));
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_supplier_application_baas(p_supplier_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier suppliers%ROWTYPE;
  v_missing TEXT;
BEGIN
  SELECT * INTO v_supplier FROM suppliers WHERE id = p_supplier_id;
  IF v_supplier.auth_user_id <> auth.uid() THEN RAISE EXCEPTION 'Supplier access required'; END IF;
  IF v_supplier.status NOT IN ('INCOMPLETE','NEED_MORE_INFO') THEN RAISE EXCEPTION 'Application cannot be submitted from its current status'; END IF;

  SELECT string_agg(required_type, ', ') INTO v_missing
  FROM unnest(
    CASE
      WHEN v_supplier.is_small_scale_farmer THEN ARRAY['ID_PASSPORT_COPY','OFFER_LETTER_TITLE_DEEDS','APPLICATION_FORM']
      WHEN COALESCE(v_supplier.country,'Zimbabwe') <> 'Zimbabwe' THEN ARRAY['COMPANY_PROFILE','CERTIFICATE_OF_INCORPORATION','DIRECTORS_LIST','PHYSICAL_ADDRESS_PROOF','TAX_COMPLIANCE_FOREIGN']
      ELSE ARRAY['COMPANY_PROFILE','CERTIFICATE_OF_INCORPORATION','CR14_OR_CR6','CR5','PHYSICAL_ADDRESS_PROOF','VAT_CERTIFICATE','TAX_CLEARANCE','FDMS_COMPLIANCE']
    END
  ) required_type
  WHERE NOT EXISTS (
    SELECT 1 FROM documents d
    WHERE d.supplier_id = p_supplier_id AND d.is_archived = FALSE
      AND d.document_type::TEXT = required_type
  );
  IF v_missing IS NOT NULL THEN RAISE EXCEPTION 'Missing required documents: %', v_missing; END IF;

  UPDATE suppliers SET status = 'SUBMITTED', submitted_at = NOW(), info_request_message = NULL, updated_at = NOW()
  WHERE id = p_supplier_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.suspend_supplier_baas(p_supplier_id UUID, p_reason TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_admin admin_users%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  UPDATE suppliers SET status = 'SUSPENDED', suspended_at = NOW(),
    suspension_reason = p_reason, suspension_triggered_by = v_admin.email, updated_at = NOW()
  WHERE id = p_supplier_id AND status IN ('APPROVED','COMPLIANCE_REQUIRED');
  IF NOT FOUND THEN RAISE EXCEPTION 'Only approved or compliance-required suppliers may be suspended'; END IF;
  INSERT INTO audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'SUPPLIER_SUSPENDED', 'supplier', p_supplier_id, jsonb_build_object('reason',p_reason));
END;
$$;

CREATE OR REPLACE FUNCTION public.unsuspend_supplier_baas(p_supplier_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_admin admin_users%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  UPDATE suppliers SET status = 'APPROVED', suspended_at = NULL,
    suspension_reason = NULL, suspension_triggered_by = NULL, updated_at = NOW()
  WHERE id = p_supplier_id AND status = 'SUSPENDED';
  INSERT INTO audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'SUPPLIER_RESTORED', 'supplier', p_supplier_id, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.review_profile_change_baas(
  p_request_id UUID,
  p_decision TEXT,
  p_notes TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_admin admin_users%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF p_decision NOT IN ('APPROVED','REJECTED') THEN RAISE EXCEPTION 'Invalid profile decision'; END IF;
  UPDATE profile_change_requests SET status = p_decision, reviewed_by = v_admin.id,
    reviewed_at = NOW(), review_notes = p_notes, updated_at = NOW()
  WHERE id = p_request_id AND status = 'PENDING';
  IF NOT FOUND THEN RAISE EXCEPTION 'Pending change request not found'; END IF;
  IF p_decision = 'APPROVED' THEN PERFORM apply_profile_changes(p_request_id); END IF;
  INSERT INTO audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'PROFILE_CHANGE_' || p_decision, 'profile_change_request',
    p_request_id, jsonb_build_object('notes',p_notes));
END;
$$;

REVOKE ALL ON FUNCTION public.review_supplier_baas(UUID,supplier_status,TEXT,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verify_document_baas(UUID,verification_status,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_supplier_application_baas(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.suspend_supplier_baas(UUID,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.unsuspend_supplier_baas(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_profile_change_baas(UUID,TEXT,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_supplier_baas(UUID,supplier_status,TEXT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_document_baas(UUID,verification_status,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_supplier_application_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.suspend_supplier_baas(UUID,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unsuspend_supplier_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_profile_change_baas(UUID,TEXT,TEXT) TO authenticated;

COMMIT;
