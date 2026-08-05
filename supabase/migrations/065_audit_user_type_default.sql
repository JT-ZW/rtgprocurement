-- Legacy audit_logs deployments require user_type but the newer workflow RPCs
-- identify administrators with admin_id/admin_email. Preserve compatibility by
-- defaulting omitted workflow audit records to an administrator actor.
BEGIN;

ALTER TABLE public.audit_logs
  ALTER COLUMN user_type SET DEFAULT 'admin';

COMMIT;
