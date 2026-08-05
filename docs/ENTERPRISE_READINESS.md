# RTG Supplier Portal enterprise deployment checklist

The application enforces authenticated server sessions, row-level security, private document storage, role checks, CSRF origin validation, security headers, input limits, idle logout, and audited privileged operations. The controls below must also be configured in the deployment environment; they cannot be safely enabled from application source code alone.

## Required before production

1. Apply Supabase migrations `057` through `066` in filename order. Migration `066_enterprise_audit_normalization.sql` is required for reliable audit capture on legacy databases.
2. Set `PUBLIC_APP_URL` to the single canonical HTTPS production origin. Add `${PUBLIC_APP_URL}/auth/callback` to Supabase Auth redirect URLs.
3. Keep email confirmation enabled for supplier sign-up. Configure a dedicated RTG SMTP provider and verify SPF, DKIM, and DMARC.
4. In Supabase Auth security settings:
   - enable leaked-password protection;
   - configure an absolute session lifetime and a 30-minute inactivity timeout;
   - enable single-session enforcement for administrator accounts where operationally acceptable;
   - enable CAPTCHA/Turnstile for sign-up, login, and password recovery;
   - require MFA/AAL2 for System Administrator and Procurement Manager accounts after an enrolment journey is available.
5. Store `SUPABASE_SERVICE_ROLE_KEY` only in the hosting platform's encrypted server secrets. Never expose it through a `PUBLIC_` variable, logs, or browser code. Rotate it after staff or hosting-provider changes.
6. Replace `adapter-auto` with the adapter for the chosen production platform and deploy behind HTTPS. Configure a distributed edge/WAF rate limit; the application limiter is deliberately an additional per-instance control.
7. Enable Supabase point-in-time recovery, daily restore testing, database audit-log retention, storage backups, and alerts for authentication spikes, RLS denials, failed workflow actions, and expiring compliance documents.
8. Separate development, staging, and production Supabase projects. Production data must never be copied to development without irreversible masking of personal and supplier information.

## Operational controls

- Review administrator access quarterly and immediately deactivate leavers.
- Use Procurement Officer for verification work, Procurement Manager for final decisions, and System Administrator only for identity/access administration.
- Review the audit trail and failed-login activity regularly and export it to a tamper-resistant log destination for long-term retention.
- Run `npm test` and `npm run build` before every release. Apply migrations through a controlled deployment pipeline with a tested rollback/restore procedure.
- Run dependency, secret, and SAST scanning in CI; block releases with high-severity findings.

## Data handling

- Registration drafts are tab-scoped and are cleared when saved; they are no longer retained in long-lived browser storage.
- Supplier documents remain in the private `supplier-documents` bucket and are viewed through short-lived signed URLs.
- Define and automate retention for rejected applications, audit logs, expired document versions, notifications, and supplier personal data in accordance with RTG policy and applicable Zimbabwean law.
