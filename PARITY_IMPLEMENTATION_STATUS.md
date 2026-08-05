# SvelteKit parity implementation status

This is the delivery companion to `LEGACY_TO_SVELTEKIT_PARITY_AUDIT.md`. It
records what has now been implemented in the replacement application and what
still separates it from the legacy product.

## Implemented in the first parity slice

- Removed the inherited anonymous supplier/document policies and revoked public
  access to sensitive domain tables.
- Added database-backed statutory and category document requirement groups,
  including alternative documents and expiry requirements.
- Added transactional document replacement, archived version history, stricter
  file validation, vendor deletion rules, and admin evidence uploads.
- Hardened submission, review, verification, suspension, restoration, and
  profile-change RPCs with ownership, role, state-transition, reason, document,
  and evaluation checks.
- Added notifications for submissions, lifecycle decisions, document decisions,
  profile-change decisions, and messages.
- Upgraded registration validation and failure compensation, registration draft
  recovery, vendor document checklists, admin requirement assessment, expiry
  confirmation, review evidence, and role-aware controls.
- Prevented non-System Administrators from opening user-management sections and
  removed those navigation items for other roles.

## Still required for full legacy parity

### Release-critical validation

- Apply migrations 057-062 to a clean staging clone of the legacy database and
  execute every scenario in `ACCEPTANCE_TESTS.md`.
- Add PostgreSQL/RLS integration tests using real vendor, procurement, manager,
  and system-admin JWT claims. The repository validator checks structure and
  required guards but does not execute SQL.
- Validate legacy data conversion: auth-user linking, document storage keys,
  duplicate versions, null archive flags, and every historic enum value.

### Product functionality

- Minimal admin-led supplier creation and invitation exists, but the full legacy
  people/reference/farmer/document wizard and admin-side draft completion flow
  remain to be ported.
- System-admin internal-user creation/listing exists; editing roles,
  activation/deactivation, deletion, unlock, and reset workflows remain.
- Basic supplier CSV export exists. Audit exports, advanced analytics, category
  reports, branded PDF/Excel output, and the full legacy reporting set remain.
- Expiry scanning/escalation, automatic compliance suspension, scheduled email
  delivery, and retry/dead-letter handling remain operational work.
- Messaging still needs attachments, richer thread administration, and explicit
  email orchestration parity.
- The full farmer-specific application experience, previews, and all legacy
  printable/downloadable forms need a dedicated parity pass.

### Quality and operations

- Add browser end-to-end tests for registration, submission, review, document
  replacement, profile changes, suspension, and cross-account isolation.
- Complete accessibility, mobile-layout, empty/error-state, and performance QA.
- Configure production monitoring, backups, migration rollback rehearsals,
  notification secrets/webhooks, and a documented cutover window.

## Recommended next delivery slice

Build the audited System Administrator and admin-created vendor workflows first,
then port reporting/exports. In parallel, introduce Supabase-backed integration
tests so every subsequent parity change is checked against real RLS behavior.
