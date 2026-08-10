# Supabase cutover

1. Back up the production Supabase project.
2. Confirm the existing migrations through `056_add_procurement_officer_role.sql` are applied.
3. Run `migrations/057_sveltekit_baas.sql` in the Supabase SQL editor.
4. Run the auth-linking script for existing suppliers and administrators.
5. Copy existing S3 objects into the private `supplier-documents` bucket. Preserve each database record's `s3_key`, or update it to the new object path.
6. Test one vendor and one administrator account before disabling FastAPI.

The service-role key belongs only in the SvelteKit server environment. Never prefix it with `PUBLIC_` or expose it to browser code.

## MailerSend delivery

Configure these secrets for the deployed Edge Functions when email delivery is enabled:

- `MAILERSEND_API_KEY`
- `MAILERSEND_FROM_EMAIL`
- `MAILERSEND_FROM_NAME`
- `NOTIFICATION_WEBHOOK_SECRET`

`notify` is intended to be called by a trusted database webhook after a notification row is created. `mailer_two` accepts the same custom HTML and template-based payloads used by the Gateway Stream mailer. Never commit API keys or sender credentials.

## Security advisor follow-up

1. Apply migrations through `072_function_privileges_hardening.sql`, then rerun the Supabase Database Advisor. Supplier workflow RPCs remain available to authenticated users, while anonymous execution is removed.
2. In Supabase Dashboard, open Authentication → Password Security and enable **Leaked password protection**. This Auth setting is managed by Supabase and cannot be enabled by PostgreSQL migration SQL.
3. Keep the `service_role` key server-side only; never expose it through a `PUBLIC_` environment variable.
