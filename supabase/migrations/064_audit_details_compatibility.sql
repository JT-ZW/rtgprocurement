-- Restore the structured audit payload expected by the BaaS workflow RPCs.
-- Older deployments created audit_logs without this column, which caused
-- verification/review operations to fail after the business change itself.
BEGIN;

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs (target_type, target_id);

COMMIT;
