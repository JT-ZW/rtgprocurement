BEGIN;

-- Postal codes are not required for Zimbabwean suppliers and are optional
-- everywhere else. Keep the field nullable at the database layer as well.
ALTER TABLE public.suppliers
  ALTER COLUMN postal_code DROP NOT NULL;

COMMIT;
