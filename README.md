# RTG Supplier Portal — SvelteKit + Supabase

This folder is the SvelteKit replacement for the Next.js and FastAPI application. The existing `frontend` and `backend` folders are untouched.

## Stack

- SvelteKit 2 / Svelte 5
- Supabase Auth for vendor and internal accounts
- Supabase Postgres with Row Level Security
- Supabase Storage for private supplier files
- Supabase database functions for audited privileged workflows
- Optional Supabase Edge Functions for in-app and MailerSend email notifications

Supplier account verification is sent by Supabase Auth. Configure custom SMTP in the
Supabase project before testing with external email addresses; the default Supabase
SMTP service is restricted to project team addresses and is heavily rate-limited. Keep
email confirmation enabled and add `${PUBLIC_APP_URL}/auth/callback` to the Auth
redirect URL allow-list.

## Local setup

1. Copy `.env.example` to `.env`.
2. Add the public Supabase URL and anonymous key.
3. Add the service-role key only to the private `SUPABASE_SERVICE_ROLE_KEY` variable.
4. Install packages with `npm install`.
5. Run `npm run dev`.

During local migration work, if the root `.env` is absent, Vite can reuse
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from
`procurement/frontend/.env.local`, plus `SUPABASE_SERVICE_KEY` from
`procurement/backend/.env`. Root `.env` values take precedence. This fallback is
development-only; production must define the new variables shown in
`.env.example` explicitly.

After migrations 057-062 are applied, promote an existing confirmed Auth user
with:

```powershell
node scripts/promote-supabase-admin.mjs --email=Jeffrey.Murungweni@rtg.co.zw
```

This deactivates other admin profiles while preserving their IDs and audit
history; it intentionally does not delete `admin_users` rows referenced by
`audit_logs`.

## Production cutover

1. Back up Supabase.
2. Apply the SvelteKit migrations in numeric order, from
   `supabase/migrations/057_sveltekit_baas.sql` through
   `supabase/migrations/063_registration_consent_and_farmer_form.sql`.
3. Run `node scripts/link-existing-users.mjs` for a dry run.
4. Run `node scripts/link-existing-users.mjs --apply` when ready to invite and link existing users.
5. Copy S3 documents into the private `supplier-documents` bucket and retain/update each document's `s3_key`.
6. Deploy the `notify` Edge Function and configure `NOTIFICATION_WEBHOOK_SECRET`, `MAILERSEND_API_KEY`, `MAILERSEND_FROM_EMAIL`, and `MAILERSEND_FROM_NAME` if email delivery is required. Call it only from a trusted Supabase Database Webhook with the matching `x-webhook-secret` header. The `mailer_two` function uses the same MailerSend API contract for direct transactional sends.
7. Validate vendor and administrator acceptance scenarios in `ACCEPTANCE_TESTS.md`.
8. Point production traffic to SvelteKit, then retire FastAPI after an agreed rollback window.

Existing password hashes cannot be imported into Supabase Auth. Existing users must accept an invitation or use password recovery once their accounts are linked.

## Verification

- `npm test` runs the Svelte/TypeScript checks and validates that the ordered
  migration set still contains its critical security and workflow guards.
- `npm run build` creates the production SvelteKit bundle.
- Database migrations must also be applied to a staging Supabase project before
  release; the local migration validator is intentionally not a PostgreSQL
  execution test.

The implementation status and remaining parity work are tracked in
`PARITY_IMPLEMENTATION_STATUS.md`; full manual scenarios are in
`ACCEPTANCE_TESTS.md`.
