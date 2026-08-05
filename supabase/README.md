# Supabase cutover

1. Back up the production Supabase project.
2. Confirm the existing migrations through `056_add_procurement_officer_role.sql` are applied.
3. Run `migrations/057_sveltekit_baas.sql` in the Supabase SQL editor.
4. Run the auth-linking script for existing suppliers and administrators.
5. Copy existing S3 objects into the private `supplier-documents` bucket. Preserve each database record's `s3_key`, or update it to the new object path.
6. Test one vendor and one administrator account before disabling FastAPI.

The service-role key belongs only in the SvelteKit server environment. Never prefix it with `PUBLIC_` or expose it to browser code.
