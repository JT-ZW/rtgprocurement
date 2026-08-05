-- Registration consent is captured at account creation and retained with the
-- supplier application. Farmer details remain in the legacy farmer form table.
BEGIN;

ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS privacy_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS privacy_consent_version TEXT;

COMMENT ON COLUMN public.suppliers.privacy_consent_at IS
  'Timestamp at which the supplier accepted the registration privacy declaration.';
COMMENT ON COLUMN public.suppliers.privacy_consent_version IS
  'Version identifier for the privacy declaration accepted by the supplier.';

COMMIT;
