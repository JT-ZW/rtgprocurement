-- Transactional document versioning and hardened supplier workflows.
-- Run after 059_document_requirements.sql.

BEGIN;

-- Preserve one active version of a document type while allowing archived history.
ALTER TABLE public.documents DROP CONSTRAINT IF EXISTS unique_document_per_supplier;

WITH ranked AS (
  SELECT id,
    row_number() OVER (
      PARTITION BY supplier_id, document_type
      ORDER BY uploaded_at DESC NULLS LAST, id DESC
    ) AS position
  FROM public.documents
  WHERE COALESCE(is_archived, FALSE) = FALSE
)
UPDATE public.documents d
SET is_archived = TRUE, archived_at = COALESCE(d.archived_at, NOW())
FROM ranked r
WHERE d.id = r.id AND r.position > 1;

-- Legacy rows predate the archive flag and may contain NULL. Normalize them so
-- the partial uniqueness rule also covers the surviving active version.
UPDATE public.documents SET is_archived = FALSE WHERE is_archived IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_documents_active_supplier_type
  ON public.documents (supplier_id, document_type)
  WHERE is_archived = FALSE;

-- All metadata changes now go through transactional RPCs.
REVOKE INSERT, UPDATE, DELETE ON public.documents FROM authenticated;
GRANT SELECT ON public.documents TO authenticated;

-- Admins may manage objects in a valid supplier folder. Vendors remain limited
-- to their own supplier folder by the policies created in migration 057.
DROP POLICY IF EXISTS "baas_storage_insert" ON storage.objects;
CREATE POLICY "baas_storage_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'supplier-documents'
    AND (
      (storage.foldername(name))[1] = public.current_supplier_id()::TEXT
      OR (
        public.is_procurement_admin()
        AND EXISTS (
          SELECT 1 FROM public.suppliers s
          WHERE s.id::TEXT = (storage.foldername(name))[1]
        )
      )
    )
  );

DROP POLICY IF EXISTS "baas_storage_update" ON storage.objects;
CREATE POLICY "baas_storage_update" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'supplier-documents'
    AND ((storage.foldername(name))[1] = public.current_supplier_id()::TEXT OR public.is_procurement_admin())
  )
  WITH CHECK (
    bucket_id = 'supplier-documents'
    AND ((storage.foldername(name))[1] = public.current_supplier_id()::TEXT OR public.is_procurement_admin())
  );

DROP POLICY IF EXISTS "baas_storage_delete" ON storage.objects;
CREATE POLICY "baas_storage_delete" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'supplier-documents'
    AND ((storage.foldername(name))[1] = public.current_supplier_id()::TEXT OR public.is_procurement_admin())
  );

CREATE OR REPLACE FUNCTION public.replace_supplier_document_baas(
  p_document_type TEXT,
  p_s3_key TEXT,
  p_file_name TEXT,
  p_file_size INTEGER,
  p_content_type TEXT,
  p_expiry_date DATE DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier public.suppliers%ROWTYPE;
  v_document_id UUID := gen_random_uuid();
  v_requires_expiry BOOLEAN;
BEGIN
  SELECT * INTO v_supplier FROM public.suppliers
  WHERE id = public.current_supplier_id() FOR UPDATE;
  IF v_supplier.id IS NULL THEN RAISE EXCEPTION 'Supplier access required'; END IF;
  IF v_supplier.status::TEXT NOT IN ('INCOMPLETE','NEED_MORE_INFO','SUBMITTED','UNDER_REVIEW','APPROVED','COMPLIANCE_REQUIRED','SUSPENDED') THEN
    RAISE EXCEPTION 'Documents cannot be uploaded in the current supplier status';
  END IF;
  IF p_file_size <= 0 OR p_file_size > 20971520 THEN RAISE EXCEPTION 'Files must be 20 MB or smaller'; END IF;
  IF p_content_type NOT IN ('application/pdf','image/jpeg','image/png') THEN RAISE EXCEPTION 'Only PDF, JPG, and PNG files are accepted'; END IF;
  IF p_s3_key NOT LIKE v_supplier.id::TEXT || '/%' THEN RAISE EXCEPTION 'Invalid supplier document path'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'document_type' AND e.enumlabel = p_document_type
  ) THEN RAISE EXCEPTION 'Unsupported document type: %', p_document_type; END IF;

  SELECT bool_or(o.requires_expiry) INTO v_requires_expiry
  FROM public.document_requirement_options o WHERE o.document_type = p_document_type;
  v_requires_expiry := COALESCE(v_requires_expiry, p_document_type NOT IN (
    'COMPANY_PROFILE','CERTIFICATE_OF_INCORPORATION','CR14_OR_CR6','CR5',
    'DIRECTORS_LIST','ID_PASSPORT_COPY','PHYSICAL_ADDRESS_PROOF','OFFER_LETTER_TITLE_DEEDS',
    'EVALUATION_FORM','SUSPENSION_EVIDENCE','SHEQ_POLICY','INTERNAL_QMS',
    'MATERIAL_SAFETY_DATA_SHEETS','GOTS_BCI_CERT','OEKO_TEX_CERT','APPLICATION_FORM',
    'SAFETY_METHOD_STATEMENT','RESCUE_PLAN','VAT_CERTIFICATE','FDMS_COMPLIANCE',
    'DEALERSHIP_CERTIFICATE','ADDITIONAL_SUPPORTING_DOCUMENT_1','ADDITIONAL_SUPPORTING_DOCUMENT_2',
    'ADDITIONAL_SUPPORTING_DOCUMENT_3','ADDITIONAL_SUPPORTING_DOCUMENT_4','ADDITIONAL_SUPPORTING_DOCUMENT_5'
  ));
  IF v_requires_expiry AND p_expiry_date IS NULL THEN
    RAISE EXCEPTION 'An expiry date is required for this document type';
  END IF;

  UPDATE public.documents SET is_archived = TRUE, archived_at = NOW()
  WHERE supplier_id = v_supplier.id AND document_type::TEXT = p_document_type
    AND COALESCE(is_archived, FALSE) = FALSE;

  INSERT INTO public.documents (
    id, supplier_id, document_type, s3_key, file_name, file_size, content_type,
    verification_status, uploaded_at, expiry_date, uploaded_by,
    is_archived, is_supplementary, added_post_approval_at
  ) VALUES (
    v_document_id, v_supplier.id, p_document_type::document_type, p_s3_key,
    p_file_name, p_file_size, p_content_type, 'PENDING', NOW(), p_expiry_date, NULL,
    FALSE, v_supplier.status::TEXT IN ('APPROVED','COMPLIANCE_REQUIRED','SUSPENDED'),
    CASE WHEN v_supplier.status::TEXT IN ('APPROVED','COMPLIANCE_REQUIRED','SUSPENDED') THEN NOW() ELSE NULL END
  );

  UPDATE public.documents SET replaced_by = v_document_id
  WHERE supplier_id = v_supplier.id AND document_type::TEXT = p_document_type
    AND is_archived = TRUE AND replaced_by IS NULL AND id <> v_document_id;

  RETURN v_document_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_supplier_document_baas(p_document_id UUID)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_document public.documents%ROWTYPE;
  v_supplier public.suppliers%ROWTYPE;
BEGIN
  SELECT * INTO v_document FROM public.documents WHERE id = p_document_id;
  IF v_document.id IS NULL THEN RAISE EXCEPTION 'Document not found'; END IF;
  SELECT * INTO v_supplier FROM public.suppliers WHERE id = v_document.supplier_id;
  IF v_supplier.auth_user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Supplier access required'; END IF;
  IF v_supplier.status::TEXT NOT IN ('INCOMPLETE','NEED_MORE_INFO') THEN
    RAISE EXCEPTION 'Documents can only be deleted while an application is editable';
  END IF;
  IF v_document.verification_status::TEXT NOT IN ('PENDING','REJECTED') THEN
    RAISE EXCEPTION 'Verified documents cannot be deleted';
  END IF;
  DELETE FROM public.documents WHERE id = p_document_id;
  RETURN v_document.s3_key;
END;
$$;

CREATE OR REPLACE FUNCTION public.upload_admin_evidence_baas(
  p_supplier_id UUID,
  p_document_type TEXT,
  p_s3_key TEXT,
  p_file_name TEXT,
  p_file_size INTEGER,
  p_content_type TEXT
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_document_id UUID := gen_random_uuid();
BEGIN
  SELECT * INTO v_admin FROM public.admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF p_document_type NOT IN ('EVALUATION_FORM','SUSPENSION_EVIDENCE') THEN RAISE EXCEPTION 'Invalid admin evidence type'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.suppliers WHERE id = p_supplier_id) THEN RAISE EXCEPTION 'Supplier not found'; END IF;
  IF p_content_type <> 'application/pdf' THEN RAISE EXCEPTION 'Admin evidence must be a PDF file'; END IF;
  IF p_file_size <= 0 OR p_file_size > 20971520 THEN RAISE EXCEPTION 'Files must be 20 MB or smaller'; END IF;
  IF p_s3_key NOT LIKE p_supplier_id::TEXT || '/%' THEN RAISE EXCEPTION 'Invalid supplier document path'; END IF;

  UPDATE public.documents SET is_archived = TRUE, archived_at = NOW()
  WHERE supplier_id = p_supplier_id AND document_type::TEXT = p_document_type
    AND COALESCE(is_archived, FALSE) = FALSE;

  INSERT INTO public.documents (
    id, supplier_id, document_type, s3_key, file_name, file_size, content_type,
    verification_status, verification_comments, uploaded_at, verified_at,
    verified_by, uploaded_by, is_archived
  ) VALUES (
    v_document_id, p_supplier_id, p_document_type::document_type, p_s3_key,
    p_file_name, p_file_size, p_content_type, 'VERIFIED',
    'Uploaded by procurement', NOW(), NOW(), v_admin.id, v_admin.id, FALSE
  );

  UPDATE public.documents SET replaced_by = v_document_id
  WHERE supplier_id = p_supplier_id AND document_type::TEXT = p_document_type
    AND is_archived = TRUE AND replaced_by IS NULL AND id <> v_document_id;

  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, p_document_type || '_UPLOADED', 'document', v_document_id,
    jsonb_build_object('supplier_id',p_supplier_id,'file_name',p_file_name));
  RETURN v_document_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.supplier_requirements_complete_baas(p_supplier_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_complete BOOLEAN;
BEGIN
  SELECT NOT EXISTS (
    SELECT 1 FROM public.get_supplier_document_requirements_baas(p_supplier_id) r
    WHERE r.is_mandatory AND NOT r.is_satisfied
  ) INTO v_complete;
  RETURN COALESCE(v_complete, FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_supplier_application_baas(p_supplier_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier public.suppliers%ROWTYPE;
  v_people INTEGER;
  v_references INTEGER;
  v_missing TEXT;
BEGIN
  SELECT * INTO v_supplier FROM public.suppliers WHERE id = p_supplier_id FOR UPDATE;
  IF v_supplier.id IS NULL THEN RAISE EXCEPTION 'Supplier not found'; END IF;
  IF v_supplier.auth_user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Supplier access required'; END IF;
  IF v_supplier.status::TEXT NOT IN ('INCOMPLETE','NEED_MORE_INFO') THEN
    RAISE EXCEPTION 'Application cannot be submitted from its current status';
  END IF;
  IF NULLIF(trim(v_supplier.company_name), '') IS NULL
     OR NULLIF(trim(v_supplier.contact_person_name), '') IS NULL
     OR NULLIF(trim(v_supplier.email), '') IS NULL
     OR NULLIF(trim(COALESCE(v_supplier.phone,'')), '') IS NULL
     OR NULLIF(trim(COALESCE(v_supplier.country,'')), '') IS NULL THEN
    RAISE EXCEPTION 'Complete the company, contact, phone, and location profile before submitting';
  END IF;
  IF NOT v_supplier.is_small_scale_farmer
     AND (NULLIF(trim(COALESCE(v_supplier.registration_number,'')), '') IS NULL
       OR NULLIF(trim(COALESCE(v_supplier.tax_id,'')), '') IS NULL) THEN
    RAISE EXCEPTION 'Registration number and tax ID are required for formal suppliers';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.supplier_categories sc
    WHERE sc.supplier_id = p_supplier_id AND sc.category::TEXT = 'OTHER'
  ) AND NULLIF(trim(COALESCE(v_supplier.other_category_name,'')), '') IS NULL THEN
    RAISE EXCEPTION 'Describe the Other business category before submitting';
  END IF;

  SELECT count(*) INTO v_people FROM public.supplier_key_persons WHERE supplier_id = p_supplier_id;
  SELECT count(*) INTO v_references FROM public.supplier_trade_references WHERE supplier_id = p_supplier_id;
  IF v_supplier.is_small_scale_farmer AND v_people < 1 THEN RAISE EXCEPTION 'A farmer contact person is required'; END IF;
  IF NOT v_supplier.is_small_scale_farmer AND v_people < 1 THEN RAISE EXCEPTION 'At least one director is required'; END IF;
  IF v_references < 1 THEN RAISE EXCEPTION 'At least one trade reference is required'; END IF;

  SELECT string_agg(r.label, ', ' ORDER BY r.label) INTO v_missing
  FROM public.get_supplier_document_requirements_baas(p_supplier_id) r
  WHERE r.is_mandatory AND NOT r.is_satisfied;
  IF v_missing IS NOT NULL THEN RAISE EXCEPTION 'Missing required documents: %', v_missing; END IF;

  SELECT string_agg(DISTINCT o.label, ', ' ORDER BY o.label) INTO v_missing
  FROM public.documents d
  JOIN public.document_requirement_options o ON o.document_type = d.document_type::TEXT
  WHERE d.supplier_id = p_supplier_id AND COALESCE(d.is_archived,FALSE) = FALSE
    AND o.requires_expiry AND d.expiry_date IS NULL;
  IF v_missing IS NOT NULL THEN RAISE EXCEPTION 'Expiry dates are required for: %', v_missing; END IF;

  UPDATE public.suppliers SET status = 'SUBMITTED', submitted_at = NOW(),
    info_request_message = NULL, updated_at = NOW() WHERE id = p_supplier_id;

  INSERT INTO public.notifications (
    recipient_id, recipient_type, type, title, message, action_url,
    resource_type, resource_id, send_email
  )
  SELECT a.id, 'admin', 'application_submitted', 'New supplier application',
    v_supplier.company_name || ' submitted an application for review',
    '/admin/supplier/' || p_supplier_id::TEXT, 'supplier', p_supplier_id, TRUE
  FROM public.admin_users a WHERE a.is_active = TRUE;
END;
$$;

-- Replace the permissive workflow RPCs introduced in migration 057.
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
  v_admin public.admin_users%ROWTYPE;
  v_supplier public.suppliers%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM public.admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL OR v_admin.role::TEXT NOT IN ('SYSTEM_ADMIN','PROCUREMENT_MANAGER') THEN
    RAISE EXCEPTION 'Procurement Manager access required';
  END IF;
  SELECT * INTO v_supplier FROM public.suppliers WHERE id = p_supplier_id FOR UPDATE;
  IF v_supplier.id IS NULL THEN RAISE EXCEPTION 'Supplier not found'; END IF;

  IF p_decision::TEXT NOT IN ('UNDER_REVIEW','APPROVED','REJECTED','NEED_MORE_INFO') THEN
    RAISE EXCEPTION 'Unsupported supplier review decision';
  END IF;

  IF p_decision = 'UNDER_REVIEW' AND v_supplier.status::TEXT <> 'SUBMITTED' THEN
    RAISE EXCEPTION 'Only submitted applications can enter review';
  ELSIF p_decision IN ('APPROVED','REJECTED','NEED_MORE_INFO')
    AND v_supplier.status::TEXT NOT IN ('SUBMITTED','UNDER_REVIEW') THEN
    RAISE EXCEPTION 'This decision is not valid from the current supplier status';
  END IF;
  IF p_decision IN ('REJECTED','NEED_MORE_INFO') AND length(trim(COALESCE(p_reason,''))) < 10 THEN
    RAISE EXCEPTION 'A clear supplier-facing reason of at least 10 characters is required';
  END IF;
  IF p_decision IN ('APPROVED','REJECTED') AND NOT EXISTS (
    SELECT 1 FROM public.documents WHERE supplier_id = p_supplier_id
      AND document_type::TEXT = 'EVALUATION_FORM' AND COALESCE(is_archived,FALSE) = FALSE
  ) THEN RAISE EXCEPTION 'A supplier evaluation form is required before the final decision'; END IF;
  IF p_decision = 'APPROVED' AND NOT public.supplier_requirements_complete_baas(p_supplier_id) THEN
    RAISE EXCEPTION 'All mandatory supplier and category documents are required before approval';
  END IF;
  IF p_decision = 'APPROVED' AND EXISTS (
    SELECT 1 FROM public.documents WHERE supplier_id = p_supplier_id
      AND COALESCE(is_archived,FALSE) = FALSE
      AND document_type::TEXT NOT IN ('EVALUATION_FORM','SUSPENSION_EVIDENCE')
      AND verification_status::TEXT <> 'VERIFIED'
  ) THEN RAISE EXCEPTION 'All active supplier documents must be verified before approval'; END IF;

  UPDATE public.suppliers SET
    status = p_decision,
    admin_notes = p_notes,
    rejection_reason = CASE WHEN p_decision = 'REJECTED' THEN p_reason ELSE NULL END,
    info_request_message = CASE WHEN p_decision = 'NEED_MORE_INFO' THEN p_reason ELSE NULL END,
    reviewed_at = NOW(), reviewed_by = v_admin.id, updated_at = NOW()
  WHERE id = p_supplier_id;

  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'SUPPLIER_' || p_decision::TEXT, 'supplier', p_supplier_id,
    jsonb_build_object('old_status',v_supplier.status::TEXT,'notes',p_notes,'reason',p_reason));
  INSERT INTO public.notifications (
    recipient_id, recipient_type, type, title, message, action_url,
    resource_type, resource_id, send_email
  ) VALUES (
    p_supplier_id, 'vendor', 'supplier_status_change',
    'Application ' || replace(initcap(p_decision::TEXT),'_',' '),
    COALESCE(p_reason, 'Your supplier application status has been updated.'),
    '/vendor/dashboard', 'supplier', p_supplier_id, TRUE
  );
END;
$$;

DROP FUNCTION IF EXISTS public.verify_document_baas(UUID,verification_status,TEXT);
CREATE OR REPLACE FUNCTION public.verify_document_baas(
  p_document_id UUID,
  p_decision verification_status,
  p_comments TEXT DEFAULT NULL,
  p_expiry_date DATE DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_document public.documents%ROWTYPE;
  v_supplier public.suppliers%ROWTYPE;
  v_requires_expiry BOOLEAN;
BEGIN
  SELECT * INTO v_admin FROM public.admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  SELECT * INTO v_document FROM public.documents WHERE id = p_document_id AND COALESCE(is_archived,FALSE) = FALSE;
  IF v_document.id IS NULL THEN RAISE EXCEPTION 'Active document not found'; END IF;
  IF p_decision::TEXT NOT IN ('VERIFIED','REJECTED') THEN
    RAISE EXCEPTION 'Document decision must be VERIFIED or REJECTED';
  END IF;
  IF p_decision = 'REJECTED' AND length(trim(COALESCE(p_comments,''))) < 5 THEN
    RAISE EXCEPTION 'A rejection reason of at least 5 characters is required';
  END IF;

  SELECT bool_or(o.requires_expiry) INTO v_requires_expiry
  FROM public.document_requirement_options o WHERE o.document_type = v_document.document_type::TEXT;
  IF COALESCE(v_requires_expiry,FALSE) AND p_decision = 'VERIFIED'
    AND COALESCE(p_expiry_date,v_document.expiry_date) IS NULL THEN
    RAISE EXCEPTION 'Confirm the document expiry date before verification';
  END IF;

  UPDATE public.documents SET verification_status = p_decision,
    verification_comments = p_comments, verified_at = NOW(), verified_by = v_admin.id,
    expiry_date = COALESCE(p_expiry_date,expiry_date)
  WHERE id = p_document_id;

  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'DOCUMENT_' || p_decision::TEXT, 'document', p_document_id,
    jsonb_build_object('supplier_id',v_document.supplier_id,'comments',p_comments,'expiry_date',COALESCE(p_expiry_date,v_document.expiry_date)));
  INSERT INTO public.notifications (
    recipient_id, recipient_type, type, title, message, action_url,
    resource_type, resource_id, send_email
  ) VALUES (
    v_document.supplier_id, 'vendor', 'document_verification',
    replace(initcap(v_document.document_type::TEXT),'_',' ') || ' ' || lower(p_decision::TEXT),
    COALESCE(p_comments, 'Procurement completed the document review.'),
    '/vendor/documents', 'document', p_document_id, p_decision = 'REJECTED'
  );

  SELECT * INTO v_supplier FROM public.suppliers WHERE id = v_document.supplier_id;
  IF p_decision = 'VERIFIED'
     AND (v_supplier.status::TEXT = 'COMPLIANCE_REQUIRED'
       OR (v_supplier.status::TEXT = 'SUSPENDED' AND v_supplier.suspension_triggered_by = 'SYSTEM'))
     AND public.supplier_requirements_complete_baas(v_supplier.id)
     AND NOT EXISTS (
       SELECT 1 FROM public.documents d WHERE d.supplier_id = v_supplier.id
         AND COALESCE(d.is_archived,FALSE) = FALSE
         AND (d.verification_status::TEXT <> 'VERIFIED' OR (d.expiry_date IS NOT NULL AND d.expiry_date < CURRENT_DATE))
     ) THEN
    UPDATE public.suppliers SET status = 'APPROVED', suspended_at = NULL,
      suspension_reason = NULL, suspension_triggered_by = NULL, updated_at = NOW()
    WHERE id = v_supplier.id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.suspend_supplier_baas(p_supplier_id UUID, p_reason TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_admin public.admin_users%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM public.admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL OR v_admin.role::TEXT NOT IN ('SYSTEM_ADMIN','PROCUREMENT_MANAGER') THEN
    RAISE EXCEPTION 'Procurement Manager access required';
  END IF;
  IF length(trim(COALESCE(p_reason,''))) < 10 THEN RAISE EXCEPTION 'A suspension reason of at least 10 characters is required'; END IF;
  UPDATE public.suppliers SET status = 'SUSPENDED', suspended_at = NOW(),
    suspension_reason = p_reason, suspension_triggered_by = v_admin.email, updated_at = NOW()
  WHERE id = p_supplier_id AND status::TEXT IN ('APPROVED','COMPLIANCE_REQUIRED');
  IF NOT FOUND THEN RAISE EXCEPTION 'Only approved or compliance-required suppliers may be suspended'; END IF;
  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'SUPPLIER_SUSPENDED', 'supplier', p_supplier_id, jsonb_build_object('reason',p_reason));
  INSERT INTO public.notifications (recipient_id,recipient_type,type,title,message,action_url,resource_type,resource_id,send_email)
  VALUES (p_supplier_id,'vendor','supplier_status_change','Supplier account suspended',p_reason,
    '/vendor/dashboard','supplier',p_supplier_id,TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.unsuspend_supplier_baas(p_supplier_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_supplier public.suppliers%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM public.admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL OR v_admin.role::TEXT NOT IN ('SYSTEM_ADMIN','PROCUREMENT_MANAGER') THEN
    RAISE EXCEPTION 'Procurement Manager access required';
  END IF;
  SELECT * INTO v_supplier FROM public.suppliers WHERE id = p_supplier_id FOR UPDATE;
  IF v_supplier.id IS NULL OR v_supplier.status::TEXT NOT IN ('SUSPENDED','COMPLIANCE_REQUIRED') THEN
    RAISE EXCEPTION 'Supplier is not suspended or compliance-required';
  END IF;
  IF NOT public.supplier_requirements_complete_baas(p_supplier_id) OR EXISTS (
    SELECT 1 FROM public.documents d WHERE d.supplier_id = p_supplier_id
      AND COALESCE(d.is_archived,FALSE) = FALSE
      AND (d.verification_status::TEXT <> 'VERIFIED' OR (d.expiry_date IS NOT NULL AND d.expiry_date < CURRENT_DATE))
      AND d.document_type::TEXT <> 'SUSPENSION_EVIDENCE'
  ) THEN RAISE EXCEPTION 'Outstanding, expired, or unverified documents must be resolved first'; END IF;
  IF COALESCE(v_supplier.suspension_triggered_by,'SYSTEM') <> 'SYSTEM' AND NOT EXISTS (
    SELECT 1 FROM public.documents d WHERE d.supplier_id = p_supplier_id
      AND d.document_type::TEXT = 'SUSPENSION_EVIDENCE'
      AND COALESCE(d.is_archived,FALSE) = FALSE AND d.verification_status::TEXT = 'VERIFIED'
  ) THEN RAISE EXCEPTION 'Upload suspension resolution evidence before restoring this supplier'; END IF;

  UPDATE public.suppliers SET status = 'APPROVED', suspended_at = NULL,
    suspension_reason = NULL, suspension_triggered_by = NULL, updated_at = NOW()
  WHERE id = p_supplier_id;
  INSERT INTO public.audit_logs (admin_id, admin_email, action, target_type, target_id, details)
  VALUES (v_admin.id, v_admin.email, 'SUPPLIER_RESTORED', 'supplier', p_supplier_id, '{}'::jsonb);
  INSERT INTO public.notifications (recipient_id,recipient_type,type,title,message,action_url,resource_type,resource_id,send_email)
  VALUES (p_supplier_id,'vendor','supplier_status_change','Supplier account restored',
    'Your supplier account has been restored to approved status.','/vendor/dashboard','supplier',p_supplier_id,TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.replace_supplier_document_baas(TEXT,TEXT,TEXT,INTEGER,TEXT,DATE) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_supplier_document_baas(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upload_admin_evidence_baas(UUID,TEXT,TEXT,TEXT,INTEGER,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.supplier_requirements_complete_baas(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_supplier_application_baas(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_supplier_baas(UUID,supplier_status,TEXT,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verify_document_baas(UUID,verification_status,TEXT,DATE) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.suspend_supplier_baas(UUID,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.unsuspend_supplier_baas(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.replace_supplier_document_baas(TEXT,TEXT,TEXT,INTEGER,TEXT,DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_supplier_document_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upload_admin_evidence_baas(UUID,TEXT,TEXT,TEXT,INTEGER,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_requirements_complete_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_supplier_application_baas(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_supplier_baas(UUID,supplier_status,TEXT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_document_baas(UUID,verification_status,TEXT,DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.suspend_supplier_baas(UUID,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unsuspend_supplier_baas(UUID) TO authenticated;

COMMIT;
