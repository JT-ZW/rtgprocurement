-- Category certifications are preferred evidence, not submission blockers.
UPDATE public.document_requirement_groups
SET is_mandatory = FALSE,
    requirement_level = 'PREFERRED_CERTIFICATION'
WHERE scope = 'CATEGORY';

-- Preserve the supplier-provided name for documents that are not in the
-- configured requirement catalogue.
ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS document_label TEXT;

CREATE OR REPLACE FUNCTION public.add_supplier_custom_document_baas(
  p_document_type TEXT,
  p_document_label TEXT,
  p_s3_key TEXT,
  p_file_name TEXT,
  p_file_size BIGINT,
  p_content_type TEXT
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier public.suppliers%ROWTYPE;
  v_document_id UUID := gen_random_uuid();
  v_type TEXT := upper(trim(p_document_type));
BEGIN
  SELECT * INTO v_supplier FROM public.suppliers
  WHERE id = public.current_supplier_id() FOR UPDATE;
  IF v_supplier.id IS NULL THEN RAISE EXCEPTION 'Supplier access required'; END IF;
  IF v_type NOT IN ('ADDITIONAL_SUPPORTING_DOCUMENT_1','ADDITIONAL_SUPPORTING_DOCUMENT_2','ADDITIONAL_SUPPORTING_DOCUMENT_3','ADDITIONAL_SUPPORTING_DOCUMENT_4','ADDITIONAL_SUPPORTING_DOCUMENT_5') THEN
    RAISE EXCEPTION 'Unsupported custom document slot';
  END IF;
  IF length(trim(p_document_label)) < 2 OR length(trim(p_document_label)) > 160 THEN
    RAISE EXCEPTION 'Enter a valid document name';
  END IF;
  IF p_file_size <= 0 OR p_file_size > 5242880 THEN RAISE EXCEPTION 'Files must be 5 MB or smaller'; END IF;
  IF p_content_type NOT IN ('application/pdf','image/jpeg','image/png') THEN RAISE EXCEPTION 'Only PDF, JPG, and PNG files are accepted'; END IF;
  IF p_s3_key NOT LIKE v_supplier.id::TEXT || '/%' THEN RAISE EXCEPTION 'Invalid supplier document path'; END IF;

  UPDATE public.documents SET is_archived = TRUE, archived_at = NOW()
  WHERE supplier_id = v_supplier.id AND document_type::TEXT = v_type
    AND COALESCE(is_archived, FALSE) = FALSE;

  INSERT INTO public.documents (
    id, supplier_id, document_type, document_label, s3_key, file_name,
    file_size, content_type, verification_status, uploaded_at, uploaded_by,
    is_archived, is_supplementary, added_post_approval_at
  ) VALUES (
    v_document_id, v_supplier.id, v_type::document_type, trim(p_document_label),
    p_s3_key, p_file_name, p_file_size, p_content_type, 'PENDING', NOW(), NULL,
    FALSE, v_supplier.status::TEXT IN ('APPROVED','COMPLIANCE_REQUIRED','SUSPENDED'),
    CASE WHEN v_supplier.status::TEXT IN ('APPROVED','COMPLIANCE_REQUIRED','SUSPENDED') THEN NOW() ELSE NULL END
  );
  RETURN v_document_id;
END;
$$;

REVOKE ALL ON FUNCTION public.add_supplier_custom_document_baas(TEXT,TEXT,TEXT,TEXT,BIGINT,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_supplier_custom_document_baas(TEXT,TEXT,TEXT,TEXT,BIGINT,TEXT) TO authenticated;
