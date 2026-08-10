-- Security Advisor hardening for internal SECURITY DEFINER helpers.
-- These helpers are called by protected database functions and are not part
-- of the application's client-facing RPC surface.
BEGIN;

REVOKE EXECUTE ON FUNCTION public.current_admin_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_admin_role(TEXT[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.supplier_requirements_complete_baas(UUID) FROM PUBLIC, anon, authenticated;

COMMIT;
