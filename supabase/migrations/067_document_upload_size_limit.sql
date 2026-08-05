-- Enforce the public document upload limit at the Supabase Storage boundary.
-- Client-side checks remain for fast feedback, while this bucket limit prevents
-- oversized files from bypassing the browser and reaching the database.
BEGIN;

UPDATE storage.buckets
SET file_size_limit = 5242880
WHERE id = 'supplier-documents';

COMMIT;
