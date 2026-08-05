-- Ciphertext columns support gradual migration to KMS-backed AES-GCM encryption.
-- Existing plaintext columns remain for backwards compatibility while the
-- application migrates reads and writes safely.
BEGIN;

ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS contact_person_name_encrypted text,
  ADD COLUMN IF NOT EXISTS phone_encrypted text,
  ADD COLUMN IF NOT EXISTS tax_id_encrypted text,
  ADD COLUMN IF NOT EXISTS email_encrypted text,
  ADD COLUMN IF NOT EXISTS encryption_key_version text; 

COMMENT ON COLUMN public.suppliers.contact_person_name_encrypted IS 'AES-256-GCM ciphertext; key managed outside the database.';
COMMENT ON COLUMN public.suppliers.phone_encrypted IS 'AES-256-GCM ciphertext; key managed outside the database.';
COMMENT ON COLUMN public.suppliers.tax_id_encrypted IS 'AES-256-GCM ciphertext; key managed outside the database.';
COMMENT ON COLUMN public.suppliers.email_encrypted IS 'AES-256-GCM ciphertext; key managed outside the database.';

COMMIT;
