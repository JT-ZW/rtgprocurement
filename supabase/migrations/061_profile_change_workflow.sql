-- Field-sensitive supplier profile updates.

BEGIN;

REVOKE UPDATE ON public.suppliers FROM authenticated;
REVOKE INSERT ON public.profile_change_requests FROM authenticated;
GRANT SELECT ON public.suppliers, public.profile_change_requests TO authenticated;

CREATE OR REPLACE FUNCTION public.update_supplier_profile_baas(p_changes JSONB)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier public.suppliers%ROWTYPE;
  v_direct JSONB := '{}'::JSONB;
  v_sensitive JSONB := '{}'::JSONB;
  v_current JSONB := '{}'::JSONB;
  v_key TEXT;
  v_value JSONB;
  v_request_id UUID;
  v_editable BOOLEAN;
  direct_fields CONSTANT TEXT[] := ARRAY[
    'contact_person_name','contact_person_title','phone','website','street_address',
    'city','state_province','postal_code'
  ];
  sensitive_fields CONSTANT TEXT[] := ARRAY[
    'company_name','registration_number','tax_id','years_in_business',
    'employee_count','country'
  ];
BEGIN
  SELECT * INTO v_supplier FROM public.suppliers
  WHERE id = public.current_supplier_id() FOR UPDATE;
  IF v_supplier.id IS NULL THEN RAISE EXCEPTION 'Supplier access required'; END IF;
  v_editable := v_supplier.status::TEXT IN ('INCOMPLETE','NEED_MORE_INFO');

  FOR v_key, v_value IN SELECT key, value FROM jsonb_each(COALESCE(p_changes,'{}'::JSONB)) LOOP
    IF v_key = ANY(direct_fields) THEN
      IF to_jsonb(v_supplier)->v_key IS DISTINCT FROM v_value THEN v_direct := v_direct || jsonb_build_object(v_key,v_value); END IF;
    ELSIF v_key = ANY(sensitive_fields) THEN
      IF to_jsonb(v_supplier)->v_key IS DISTINCT FROM v_value THEN v_sensitive := v_sensitive || jsonb_build_object(v_key,v_value); END IF;
    ELSE
      RAISE EXCEPTION 'Profile field cannot be changed: %', v_key;
    END IF;
  END LOOP;

  IF v_editable THEN
    v_direct := v_direct || v_sensitive;
    v_sensitive := '{}'::JSONB;
  ELSIF v_supplier.status::TEXT NOT IN ('APPROVED','COMPLIANCE_REQUIRED','SUSPENDED')
    AND v_sensitive <> '{}'::JSONB THEN
    RAISE EXCEPTION 'Sensitive profile fields cannot be changed while the application is being reviewed';
  END IF;

  IF v_direct <> '{}'::JSONB THEN
    UPDATE public.suppliers SET
      company_name = CASE WHEN v_direct ? 'company_name' THEN v_direct->>'company_name' ELSE company_name END,
      registration_number = CASE WHEN v_direct ? 'registration_number' THEN NULLIF(v_direct->>'registration_number','') ELSE registration_number END,
      tax_id = CASE WHEN v_direct ? 'tax_id' THEN NULLIF(v_direct->>'tax_id','') ELSE tax_id END,
      years_in_business = CASE WHEN v_direct ? 'years_in_business' THEN GREATEST(0,(v_direct->>'years_in_business')::INTEGER) ELSE years_in_business END,
      employee_count = CASE WHEN v_direct ? 'employee_count' THEN NULLIF(v_direct->>'employee_count','')::INTEGER ELSE employee_count END,
      business_size = CASE WHEN v_direct ? 'employee_count' THEN
        CASE WHEN NULLIF(v_direct->>'employee_count','') IS NULL THEN NULL
             WHEN (v_direct->>'employee_count')::INTEGER < 10 THEN 'SMALL'
             WHEN (v_direct->>'employee_count')::INTEGER <= 50 THEN 'MEDIUM' ELSE 'LARGE' END::VARCHAR
        ELSE business_size END,
      country = CASE WHEN v_direct ? 'country' THEN v_direct->>'country' ELSE country END,
      contact_person_name = CASE WHEN v_direct ? 'contact_person_name' THEN v_direct->>'contact_person_name' ELSE contact_person_name END,
      contact_person_title = CASE WHEN v_direct ? 'contact_person_title' THEN v_direct->>'contact_person_title' ELSE contact_person_title END,
      phone = CASE WHEN v_direct ? 'phone' THEN v_direct->>'phone' ELSE phone END,
      website = CASE WHEN v_direct ? 'website' THEN NULLIF(v_direct->>'website','') ELSE website END,
      street_address = CASE WHEN v_direct ? 'street_address' THEN v_direct->>'street_address' ELSE street_address END,
      city = CASE WHEN v_direct ? 'city' THEN v_direct->>'city' ELSE city END,
      state_province = CASE WHEN v_direct ? 'state_province' THEN v_direct->>'state_province' ELSE state_province END,
      postal_code = CASE WHEN v_direct ? 'postal_code' THEN NULLIF(v_direct->>'postal_code','') ELSE postal_code END,
      status = CASE WHEN status::TEXT = 'NEED_MORE_INFO' THEN 'INCOMPLETE'::supplier_status ELSE status END,
      info_request_message = CASE WHEN status::TEXT = 'NEED_MORE_INFO' THEN NULL ELSE info_request_message END,
      updated_at = NOW()
    WHERE id = v_supplier.id;

    INSERT INTO public.supplier_activity_log (
      supplier_id,activity_type,activity_title,activity_description,
      actor_type,actor_id,actor_name,metadata
    ) VALUES (
      v_supplier.id,'profile_updated','Supplier profile updated',
      'Supplier updated permitted profile fields','vendor',v_supplier.id,
      v_supplier.company_name,jsonb_build_object('fields',ARRAY(SELECT jsonb_object_keys(v_direct)))
    );
  END IF;

  IF v_sensitive <> '{}'::JSONB THEN
    IF EXISTS (
      SELECT 1 FROM public.profile_change_requests
      WHERE supplier_id = v_supplier.id AND status = 'PENDING'
    ) THEN RAISE EXCEPTION 'Resolve the existing profile change request before submitting another'; END IF;

    SELECT jsonb_object_agg(key,to_jsonb(v_supplier)->key) INTO v_current
    FROM jsonb_object_keys(v_sensitive) key;
    INSERT INTO public.profile_change_requests (
      supplier_id,requested_changes,current_values,status
    ) VALUES (v_supplier.id,v_sensitive,COALESCE(v_current,'{}'::JSONB),'PENDING')
    RETURNING id INTO v_request_id;

    INSERT INTO public.notifications (
      recipient_id,recipient_type,type,title,message,action_url,
      resource_type,resource_id,send_email
    )
    SELECT a.id,'admin','profile_update_requested','Supplier profile change request',
      v_supplier.company_name || ' requested changes to controlled profile fields',
      '/admin/profile-changes','profile_change_request',v_request_id,FALSE
    FROM public.admin_users a WHERE a.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'direct_fields',ARRAY(SELECT jsonb_object_keys(v_direct)),
    'approval_required_fields',ARRAY(SELECT jsonb_object_keys(v_sensitive)),
    'approval_request_created',v_request_id IS NOT NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_supplier_profile_baas(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_supplier_profile_baas(JSONB) TO authenticated;

COMMIT;

