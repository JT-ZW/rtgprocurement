-- Add a price-tracking-only administrator role and close audit gaps for
-- vendor-side registration mutations.
-- This migration intentionally runs without an explicit transaction because
-- PostgreSQL requires ALTER TYPE ... ADD VALUE to be committed separately.

ALTER TYPE public.admin_role ADD VALUE IF NOT EXISTS 'PRICE_TRACKER';

CREATE OR REPLACE FUNCTION public.is_supplier_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND role::TEXT IN ('SYSTEM_ADMIN', 'PROCUREMENT_MANAGER', 'PROCUREMENT_OFFICER')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_price_tracking_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND role::TEXT IN ('SYSTEM_ADMIN', 'PROCUREMENT_MANAGER', 'PROCUREMENT_OFFICER', 'PRICE_TRACKER')
  )
$$;

-- Keep the legacy function name for supplier-registration policies while
-- making price tracking use its explicit module predicate below.
CREATE OR REPLACE FUNCTION public.is_procurement_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_supplier_admin()
$$;

REVOKE ALL ON FUNCTION public.is_supplier_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_price_tracking_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_supplier_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_price_tracking_admin() TO authenticated;

-- Every active administrator must be able to resolve their own profile at
-- login time, while supplier administrators retain the existing directory
-- visibility.
DROP POLICY IF EXISTS "baas_admin_profiles_select" ON public.admin_users;
CREATE POLICY "baas_admin_profiles_select" ON public.admin_users
  FOR SELECT TO authenticated
  USING (public.is_supplier_admin() OR (auth_user_id = auth.uid() AND is_active = TRUE));

-- Price tracking data is visible to all active price-tracking administrators,
-- including the new PRICE_TRACKER role.
DROP POLICY IF EXISTS "price_benchmark_items_admin_select" ON public.price_benchmark_items;
CREATE POLICY "price_benchmark_items_admin_select" ON public.price_benchmark_items
  FOR SELECT TO authenticated USING (public.is_price_tracking_admin());

DROP POLICY IF EXISTS "price_benchmark_observations_admin_select" ON public.price_benchmark_observations;
CREATE POLICY "price_benchmark_observations_admin_select" ON public.price_benchmark_observations
  FOR SELECT TO authenticated USING (public.is_price_tracking_admin());

DROP POLICY IF EXISTS "price_benchmark_batches_admin_select" ON public.price_benchmark_upload_batches;
CREATE POLICY "price_benchmark_batches_admin_select" ON public.price_benchmark_upload_batches
  FOR SELECT TO authenticated USING (public.is_price_tracking_admin());

DROP POLICY IF EXISTS "price_benchmark_lines_admin_select" ON public.price_benchmark_upload_lines;
CREATE POLICY "price_benchmark_lines_admin_select" ON public.price_benchmark_upload_lines
  FOR SELECT TO authenticated USING (public.is_price_tracking_admin());

-- Audit trail remains a supplier-registration/admin control-plane resource;
-- Price Trackers can write audit events through controlled RPCs/server actions,
-- but cannot browse supplier audit history or supplier records.
DROP POLICY IF EXISTS "baas_audit_admin_select" ON public.audit_logs;
CREATE POLICY "baas_audit_admin_select" ON public.audit_logs
  FOR SELECT TO authenticated USING (public.is_supplier_admin());

-- Capture vendor mutations performed through the registration RPCs. Service-
-- role registration writes have no auth.uid() and are audited by the SvelteKit
-- server actions, while browser-authenticated RPC writes are captured here.
CREATE OR REPLACE FUNCTION public.audit_vendor_mutation_baas()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier RECORD;
  v_row JSONB;
  v_action TEXT;
BEGIN
  IF auth.uid() IS NULL OR public.current_admin_id() IS NOT NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  SELECT id, email, company_name INTO v_supplier
  FROM public.suppliers
  WHERE auth_user_id = auth.uid()
  LIMIT 1;
  IF v_supplier.id IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_action := 'VENDOR_' || upper(TG_TABLE_NAME) || '_' || TG_OP;

  INSERT INTO public.audit_logs (
    user_type, supplier_id, user_email, user_name, action, action_description,
    resource_type, resource_id, resource_name, target_type, target_id, metadata
  ) VALUES (
    'vendor', v_supplier.id, v_supplier.email, v_supplier.company_name,
    v_action,
    'Vendor ' || lower(TG_OP) || 'd data in ' || TG_TABLE_NAME || '.',
    TG_TABLE_NAME, v_supplier.id, COALESCE(v_supplier.company_name, v_supplier.email),
    TG_TABLE_NAME, v_supplier.id,
    jsonb_build_object('operation', TG_OP, 'table', TG_TABLE_NAME, 'row_id', v_row->>'id')
  );

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

DROP TRIGGER IF EXISTS audit_vendor_suppliers_mutation ON public.suppliers;
CREATE TRIGGER audit_vendor_suppliers_mutation
  AFTER INSERT OR UPDATE OR DELETE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.audit_vendor_mutation_baas();

DROP TRIGGER IF EXISTS audit_vendor_documents_mutation ON public.documents;
CREATE TRIGGER audit_vendor_documents_mutation
  AFTER INSERT OR UPDATE OR DELETE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.audit_vendor_mutation_baas();

DROP TRIGGER IF EXISTS audit_vendor_profile_changes_mutation ON public.profile_change_requests;
CREATE TRIGGER audit_vendor_profile_changes_mutation
  AFTER INSERT OR UPDATE OR DELETE ON public.profile_change_requests
  FOR EACH ROW EXECUTE FUNCTION public.audit_vendor_mutation_baas();

DROP TRIGGER IF EXISTS audit_vendor_categories_mutation ON public.supplier_categories;
CREATE TRIGGER audit_vendor_categories_mutation
  AFTER INSERT OR UPDATE OR DELETE ON public.supplier_categories
  FOR EACH ROW EXECUTE FUNCTION public.audit_vendor_mutation_baas();

DROP TRIGGER IF EXISTS audit_vendor_key_people_mutation ON public.supplier_key_persons;
CREATE TRIGGER audit_vendor_key_people_mutation
  AFTER INSERT OR UPDATE OR DELETE ON public.supplier_key_persons
  FOR EACH ROW EXECUTE FUNCTION public.audit_vendor_mutation_baas();

DROP TRIGGER IF EXISTS audit_vendor_trade_references_mutation ON public.supplier_trade_references;
CREATE TRIGGER audit_vendor_trade_references_mutation
  AFTER INSERT OR UPDATE OR DELETE ON public.supplier_trade_references
  FOR EACH ROW EXECUTE FUNCTION public.audit_vendor_mutation_baas();

DROP TRIGGER IF EXISTS audit_vendor_farmer_form_mutation ON public.farmer_application_forms;
CREATE TRIGGER audit_vendor_farmer_form_mutation
  AFTER INSERT OR UPDATE OR DELETE ON public.farmer_application_forms
  FOR EACH ROW EXECUTE FUNCTION public.audit_vendor_mutation_baas();
