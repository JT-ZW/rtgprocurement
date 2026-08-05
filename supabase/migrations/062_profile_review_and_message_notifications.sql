-- Complete controlled profile review and message notification behavior.

BEGIN;

CREATE OR REPLACE FUNCTION public.review_profile_change_baas(
  p_request_id UUID,
  p_decision TEXT,
  p_notes TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_request public.profile_change_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_admin FROM public.admin_users WHERE id = public.current_admin_id();
  IF v_admin.id IS NULL OR v_admin.role::TEXT NOT IN ('SYSTEM_ADMIN','PROCUREMENT_MANAGER') THEN
    RAISE EXCEPTION 'Procurement Manager access required';
  END IF;
  IF p_decision NOT IN ('APPROVED','REJECTED') THEN RAISE EXCEPTION 'Invalid profile decision'; END IF;
  IF p_decision = 'REJECTED' AND length(trim(COALESCE(p_notes,''))) < 5 THEN
    RAISE EXCEPTION 'Add a rejection note of at least 5 characters';
  END IF;

  SELECT * INTO v_request FROM public.profile_change_requests
  WHERE id = p_request_id AND status = 'PENDING' FOR UPDATE;
  IF v_request.id IS NULL THEN RAISE EXCEPTION 'Pending change request not found'; END IF;

  UPDATE public.profile_change_requests SET status = p_decision,
    reviewed_by = v_admin.id, reviewed_at = NOW(), review_notes = p_notes, updated_at = NOW()
  WHERE id = p_request_id;
  IF p_decision = 'APPROVED' THEN PERFORM public.apply_profile_changes(p_request_id); END IF;

  INSERT INTO public.audit_logs (admin_id,admin_email,action,target_type,target_id,details)
  VALUES (v_admin.id,v_admin.email,'PROFILE_CHANGE_' || p_decision,
    'profile_change_request',p_request_id,jsonb_build_object('notes',p_notes,'supplier_id',v_request.supplier_id));
  INSERT INTO public.notifications (
    recipient_id,recipient_type,type,title,message,action_url,
    resource_type,resource_id,send_email
  ) VALUES (
    v_request.supplier_id,'vendor','supplier_status_change',
    'Profile changes ' || lower(p_decision),
    COALESCE(p_notes,'Procurement completed the review of your profile changes.'),
    '/vendor/profile','profile_change_request',p_request_id,TRUE
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_new_message_baas()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_thread public.message_threads%ROWTYPE;
  v_company TEXT;
BEGIN
  SELECT * INTO v_thread FROM public.message_threads WHERE id = NEW.thread_id;
  SELECT company_name INTO v_company FROM public.suppliers WHERE id = v_thread.supplier_id;

  IF NEW.sender_type = 'vendor' THEN
    INSERT INTO public.notifications (
      recipient_id,recipient_type,type,title,message,action_url,
      resource_type,resource_id,send_email
    )
    SELECT a.id,'admin','new_message','New supplier message',
      COALESCE(v_company,'A supplier') || ': ' || left(NEW.message_text,180),
      '/admin/messages','message_thread',NEW.thread_id,FALSE
    FROM public.admin_users a WHERE a.is_active = TRUE;
  ELSE
    INSERT INTO public.notifications (
      recipient_id,recipient_type,type,title,message,action_url,
      resource_type,resource_id,send_email
    ) VALUES (
      v_thread.supplier_id,'vendor','new_message','New message from procurement',
      left(NEW.message_text,220),'/vendor/messages','message_thread',NEW.thread_id,TRUE
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_new_message_baas ON public.messages;
CREATE TRIGGER trigger_notify_new_message_baas
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_message_baas();

REVOKE ALL ON FUNCTION public.review_profile_change_baas(UUID,TEXT,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_profile_change_baas(UUID,TEXT,TEXT) TO authenticated;

COMMIT;

