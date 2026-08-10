-- Durable vendor registration drafts. Drafts are private to the owning account
-- and are written by the SvelteKit server with the service role.
CREATE TABLE IF NOT EXISTS public.supplier_registration_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  step INTEGER NOT NULL DEFAULT 2 CHECK (step BETWEEN 1 AND 4),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_supplier_registration_drafts_user ON public.supplier_registration_drafts(auth_user_id);
ALTER TABLE public.supplier_registration_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "vendor_own_registration_draft" ON public.supplier_registration_drafts;
CREATE POLICY "vendor_own_registration_draft" ON public.supplier_registration_drafts
  FOR ALL TO authenticated USING (auth_user_id = auth.uid()) WITH CHECK (auth_user_id = auth.uid());
