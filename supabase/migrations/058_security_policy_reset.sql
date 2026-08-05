-- Security reset for the direct-to-Supabase SvelteKit application.
-- Run after 057_sveltekit_baas.sql.

BEGIN;

-- Migration 001 granted anonymous access for the original guest-registration API.
-- Those permissive policies must be removed before the browser talks to Supabase.
DROP POLICY IF EXISTS "Allow public to create suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Allow public to view suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Allow public to update incomplete suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Allow public to create documents" ON public.documents;
DROP POLICY IF EXISTS "Allow public to view documents" ON public.documents;
DROP POLICY IF EXISTS "Allow public to delete own documents" ON public.documents;

-- Anonymous visitors do not need database table access. Public registration is
-- handled by a SvelteKit server action using the service role.
DO $$
DECLARE
  table_name TEXT;
  protected_tables TEXT[] := ARRAY[
    'suppliers', 'documents', 'admin_users', 'audit_logs',
    'supplier_categories', 'supplier_key_persons', 'supplier_trade_references',
    'farmer_application_forms', 'profile_change_requests',
    'supplier_status_history', 'document_status_history', 'supplier_activity_log',
    'document_expiry_alerts', 'supplier_suspension_history',
    'message_threads', 'messages', 'message_categories', 'notifications',
    'saved_searches', 'search_history'
  ];
BEGIN
  FOREACH table_name IN ARRAY protected_tables LOOP
    IF to_regclass('public.' || table_name) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM anon', table_name);
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_admin_role()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::TEXT
  FROM public.admin_users
  WHERE auth_user_id = auth.uid() AND is_active = TRUE
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.has_admin_role(p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_admin_role() = ANY(p_roles), FALSE)
$$;

REVOKE ALL ON FUNCTION public.current_admin_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_admin_role(TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_admin_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_admin_role(TEXT[]) TO authenticated;

COMMIT;

