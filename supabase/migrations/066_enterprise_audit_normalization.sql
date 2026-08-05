-- Canonical audit compatibility for databases upgraded from either legacy schema.
-- Keeps resource_* and target_* aliases synchronized so every BaaS RPC and
-- SvelteKit service operation can be audited without blocking the business action.
BEGIN;

ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS user_type VARCHAR(20);
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS user_name VARCHAR(255);
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS supplier_id UUID;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS admin_email VARCHAR(255);
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS action_description TEXT;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS resource_type VARCHAR(50);
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS resource_id UUID;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS resource_name VARCHAR(255);
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS target_type VARCHAR(50);
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS target_id UUID;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS changes JSONB;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS metadata JSONB;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS details JSONB;

ALTER TABLE public.audit_logs ALTER COLUMN admin_id DROP NOT NULL;
ALTER TABLE public.audit_logs ALTER COLUMN admin_email DROP NOT NULL;
ALTER TABLE public.audit_logs ALTER COLUMN user_type SET DEFAULT 'admin';
ALTER TABLE public.audit_logs ALTER COLUMN details SET DEFAULT '{}'::jsonb;
ALTER TABLE public.audit_logs ALTER COLUMN metadata SET DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.normalize_audit_log_baas()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.user_type := COALESCE(NULLIF(NEW.user_type, ''), CASE WHEN NEW.supplier_id IS NOT NULL THEN 'vendor' ELSE 'admin' END);
  NEW.user_email := COALESCE(NEW.user_email, NEW.admin_email);
  NEW.admin_email := COALESCE(NEW.admin_email, CASE WHEN NEW.user_type = 'admin' THEN NEW.user_email ELSE NULL END);
  NEW.resource_type := COALESCE(NULLIF(NEW.resource_type, ''), NULLIF(NEW.target_type, ''), 'system');
  NEW.target_type := COALESCE(NULLIF(NEW.target_type, ''), NEW.resource_type);
  NEW.resource_id := COALESCE(NEW.resource_id, NEW.target_id);
  NEW.target_id := COALESCE(NEW.target_id, NEW.resource_id);
  NEW.details := COALESCE(NEW.details, NEW.metadata, '{}'::jsonb);
  NEW.metadata := COALESCE(NEW.metadata, NEW.details, '{}'::jsonb);
  NEW.action_description := COALESCE(NULLIF(NEW.action_description, ''), replace(initcap(NEW.action), '_', ' '));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_audit_log_baas_trigger ON public.audit_logs;
CREATE TRIGGER normalize_audit_log_baas_trigger
BEFORE INSERT OR UPDATE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.normalize_audit_log_baas();

UPDATE public.audit_logs SET
  user_type = COALESCE(NULLIF(user_type, ''), CASE WHEN supplier_id IS NOT NULL THEN 'vendor' ELSE 'admin' END),
  user_email = COALESCE(user_email, admin_email),
  resource_type = COALESCE(NULLIF(resource_type, ''), NULLIF(target_type, ''), 'system'),
  target_type = COALESCE(NULLIF(target_type, ''), NULLIF(resource_type, ''), 'system'),
  resource_id = COALESCE(resource_id, target_id),
  target_id = COALESCE(target_id, resource_id),
  details = COALESCE(details, metadata, '{}'::jsonb),
  metadata = COALESCE(metadata, details, '{}'::jsonb),
  action_description = COALESCE(NULLIF(action_description, ''), replace(initcap(action), '_', ' '));

ALTER TABLE public.audit_logs ALTER COLUMN user_type SET NOT NULL;
ALTER TABLE public.audit_logs ALTER COLUMN resource_type SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON public.audit_logs (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_time ON public.audit_logs (user_type, created_at DESC);

REVOKE ALL ON FUNCTION public.normalize_audit_log_baas() FROM PUBLIC;

COMMIT;
