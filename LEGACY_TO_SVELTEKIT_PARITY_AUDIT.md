# RTG Supplier Portal: Legacy-to-SvelteKit Parity Audit

Date: 1 August 2026  
Legacy source reviewed: `procurement/frontend`, `procurement/backend`, migrations `001`-`056`, and the SRS  
Replacement reviewed: root SvelteKit app, migration `057_sveltekit_baas.sql`, auth-link script, and `notify` Edge Function

## 1. Executive conclusion

The legacy product is a mature supplier lifecycle and compliance system, not only a registration form. It covers:

- public supplier onboarding with saved drafts;
- local, foreign, and small-scale-farmer registration variants;
- multiple business categories, directors/key persons, trade references, statutory documents, and category certification groups;
- vendor authentication, profile/document maintenance, messaging, expiry visibility, and application tracking;
- procurement review, evaluation evidence, document verification, information requests, approval/rejection, suspension/restoration, and admin-created suppliers;
- admin/vendor account management, notifications, audit, analytics, reports, expiry automation, and ESG/compliance reporting.

The SvelteKit replacement has a credible UI and BaaS foundation, but it is currently an early functional slice. Authentication, basic registration, document upload, basic vendor/admin views, basic review RPCs, messaging, profile-change requests, notification display, and CSV export exist. Many legacy rules are simplified or absent.

It is **not ready for production cutover**. The highest-priority blockers are RLS cleanup, workflow correctness, reproducible schema migration, document replacement, registration parity, and test coverage.

## 2. Legacy architecture and domain model

### Application boundaries

| Layer | Legacy implementation | Responsibility |
|---|---|---|
| Client | Next.js App Router, React, TanStack Query, Tailwind | Public registration, vendor portal, admin portal |
| API | FastAPI | Authentication, validation, authorization, workflows, audit, notifications, reports, scheduled jobs |
| Database | Supabase Postgres | Supplier records, documents, histories, messaging, alerts, compliance views/functions |
| File storage | AWS S3 | Private supplier documents through presigned URLs |
| Email | MailerSend/SMTP/SendGrid-era adapters | Transactional supplier/admin email |
| Jobs | FastAPI scheduler plus database functions | Expiry alerts, compliance-required status, suspension, restoration, cleanup |

The replacement deliberately removes FastAPI and moves authorization to Supabase Auth/RLS, privileged workflows to Postgres RPCs, files to Supabase Storage, and email delivery to an Edge Function/Postmark.

### Core legacy entities

- `suppliers`: identity, primary category, type/size/ESG indicators, contact/address, lifecycle status, review data, suspension data, and admin-registration markers.
- `supplier_categories`: up to six categories per supplier with per-category compliance state.
- `supplier_key_persons`: up to three directors for formal suppliers or one farmer contact, used in ESG calculations.
- `supplier_trade_references`: one to five references, relationship/service data, optional contract dates/spend, and consent.
- `farmer_application_forms`: farmer identity, farming activity, produce, land, location, banking, and ESG inputs.
- `documents`: statutory, category, optional, evaluation, and suspension evidence; verification, expiry, version/archive, and supplementary-upload fields.
- `admin_users`: internal identity, role, active/lock state, reset data, and last login.
- `supplier_status_history`, `document_status_history`, `supplier_activity_log`: lifecycle timeline.
- `profile_change_requests`: proposed/current values and admin decision.
- `message_threads`, `messages`, `message_categories`: two-way procurement communication.
- `notifications`: read state, action link, resource metadata, and email-delivery state.
- `document_expiry_alerts`, `supplier_suspension_history`: compliance enforcement.
- `audit_logs`: admin/system actions and resource metadata.
- reporting views/functions: dashboard statistics, compliance, ESG, trends, locations, expiry, and exports.

### Supplier status lifecycle

Nominal onboarding flow:

`INCOMPLETE -> SUBMITTED -> UNDER_REVIEW -> APPROVED`

Review branches:

- `SUBMITTED/UNDER_REVIEW -> NEED_MORE_INFO -> INCOMPLETE -> SUBMITTED`
- `SUBMITTED/UNDER_REVIEW -> REJECTED`

Post-approval compliance flow:

`APPROVED -> COMPLIANCE_REQUIRED -> SUSPENDED -> APPROVED`

The legacy implementation also supports manual suspension for approved/compliance-required suppliers and restoration after evidence/renewal review.

## 3. Legacy user workflows

### Public registration

The implemented registration screen is a five-stage workflow:

1. Account: create vendor credentials.
2. Location/type: country and small-scale-farmer classification.
3. Business: company data, up to six categories, `OTHER` description, employee-derived business size.
4. Details: contact/address, directors or farmer contact, ID/passport files, and one to five trade references.
5. Documents: supplier-type statutory documents, mandatory category certification groups, optional sustainability certifications, dealership evidence, and `OTHER` supporting documents.

The registration saves and restores a server-side draft. Submission validates the profile, statutory set, category mandatory groups, dates, people/references, and document expiry values before upload and status transition.

Supplier classification is derived as local, foreign, or local farmer. Business size is derived from employee count.

### Vendor portal

| Page | Legacy behavior |
|---|---|
| Dashboard | Status, document/readiness counts, category access, expiry alerts, recent activity, quick links |
| Documents | Active documents, verification/expiry state, renewal/rejected replacement, supplementary certifications, downloads |
| Expiry | Expiring/expired items, urgency, renewal path, alert acknowledgement |
| Profile | Complete supplier data; low-risk direct changes and sensitive approval-controlled changes; history |
| Messages | Categorized threads, priorities, full history, unread state, replies |
| Help | Process guidance, document guidance, FAQ/resources |
| Auth | Signup/login, forgot/reset/change password, vendor-only session checks |

### Procurement/admin portal

| Page | Legacy behavior |
|---|---|
| Dashboard | Overview KPIs, status/category/location/year distributions, weekly/monthly trends, recent applications |
| Suppliers | Server pagination, search, status/category/type/date filters, sorting, advanced search, bulk actions |
| Supplier detail | Full profile, people, references, categories/compliance, documents, timeline/audit, evaluation form, review and deletion |
| Register supplier | Full admin-led registration, including people, categories, documents, and vendor access |
| Suspended | Compliance-required/suspended supplier list, expired causes, evidence, suspend/restore actions |
| Expiry | Expiring, expired, pending alerts, statistics, job execution, supplier drill-down, CSV/PDF export |
| Profile changes | Pending/history, before/after comparison, approve/reject with notes |
| Messages | All threads, filters, individual/bulk messages, archive/reopen, unread handling |
| Reports | Filter preview, country/status/category/type/date filters, branded PDF and Excel exports |
| Sustainability | ESG/type/size/gender/compliance/expiry KPIs, supplier audit, filters, CSV/Excel/PDF |
| Audit | Filters, resource trail, statistics, available actions/types, export |
| Admin users | Create/edit/deactivate/delete, role changes, unlock, password reset; System Admin restrictions |
| Vendor users | Create/edit, activate/deactivate, password reset, linkage to supplier |

### Cross-cutting behavior

- Application, document, expiry, suspension, message, profile-change, password, and account events create in-app and/or email notifications.
- Significant actions are audited; lifecycle triggers create timeline history.
- Expiry jobs create alerts, move approved suppliers to `COMPLIANCE_REQUIRED`, then suspend unresolved suppliers, and restore resolved suppliers after verification.
- Category compliance is recalculated after submission, document verification, and selected reporting refreshes.
- Approval requires an admin evaluation form and all supplier documents to be verified.

## 4. Current SvelteKit implementation

### Implemented foundation

- SvelteKit 2/Svelte 5 application with shared admin/vendor shells and responsive styling.
- Supabase SSR client with cookie-backed sessions and server-side user validation.
- Separate vendor and admin login authorization checks.
- Supabase password recovery callback and reset form.
- Public five-section registration form that creates a Supabase Auth user and related supplier/category/person/reference records.
- Vendor dashboard, documents, expiry, profile, messages, and help routes.
- Admin dashboard, supplier directory/detail, admin-led basic supplier creation, expiry, suspended, profile changes, messages, audit, users, reports, and sustainability routes.
- Supabase Storage upload/download flow with a private bucket path convention.
- RLS ownership helpers and audited RPCs for review, document verification, submission, suspension, restoration, and profile-change review.
- Auth-linking script for legacy supplier/admin records.
- Optional notification/email Edge Function protected by a webhook secret.

### Current page parity

Legend: **Present** = useful parity exists; **Partial** = page exists but major legacy behavior is absent; **Missing** = no equivalent.

| Capability | State | Main gap |
|---|---|---|
| Public landing page | Present | Content differs, but the product entry path is sound |
| Registration | Partial | No draft/resume; only one person/reference; no farmer form; no inline files; no category cert groups; account created only at the end |
| Vendor login/recovery | Present | Reset redirects are vendor-oriented; no change-password/account settings; no email verification onboarding |
| Vendor dashboard | Partial | No unread-message KPI, nuanced profile completion, category access/compliance, or full activity feed |
| Vendor documents | Partial | Reduced document catalog/rules; replacement is broken by the legacy unique constraint; no supplementary/category grouping or upload audit |
| Vendor expiry | Partial | Simple date cards only; no alerts, acknowledgement, compliance state explanation, or scheduled lifecycle integration |
| Vendor profile | Partial | Only supplier columns; no category/person/reference/farmer-form editing; approved changes are all queued instead of field-sensitive handling |
| Vendor messages | Partial | Basic create/reply; no categories, priorities UI, unread mutation, archive/reopen, attachments, or notification creation |
| Vendor timeline | Partial | Status history only; no merged activity/document/message timeline or dedicated application view |
| Admin dashboard | Partial | Four cards and status bars; no robust trends/category/location/period analytics; counts are capped by row limits |
| Supplier search/list | Partial | Browser filtering over at most 1,000 rows; no pagination, category/type/date filters, sort, advanced search, or bulk actions |
| Supplier detail/review | Partial | Basic tabs/review/verify/suspend; no evaluation form, detailed compliance, full audit/messages, document comments/date correction, or deletion |
| Admin-led registration | Partial | Minimal supplier record; no full people/reference/farmer/doc workflow; exposes a temporary password in the response |
| Suspended suppliers | Partial | `SUSPENDED` only; omits `COMPLIANCE_REQUIRED`, expired causes, evidence, and guarded restoration |
| Expiry administration | Partial | Listing only; no alert/job/stat/report workflows |
| Profile changes | Partial | One-click approve/reject with no diff/detail or review notes UI |
| Admin messages | Partial | Reply only; no admin-created/bulk threads, filters, unread, archive/reopen, categories, or notification workflow |
| Audit | Partial | Last 500 rows only; no filters, pagination, statistics, resource drill-down, or export |
| Admin user management | Partial | Create/list only; no update/deactivate/delete/unlock/reset; role gating is only enforced on create action |
| Vendor account management | Partial | Supplier list is reused; no real account management operations |
| Reports | Partial | Client-side CSV only; no filter preview, branded PDF, or Excel |
| Sustainability | Partial | A few booleans/country counts; no category compliance, gender/type/size/expiry analysis, supplier audit, filters, or exports |
| Notifications | Partial | Menu/read updates exist; workflow RPCs do not create the expected notifications and the Edge Function is not an event system by itself |
| Automated expiry/compliance | Missing | Legacy scheduler/functions are not wired into the replacement operational flow |
| Automated tests | Missing | Checklist exists, but no executable unit/integration/E2E suite or test script exists |

## 5. Release-blocking findings

### P0: Legacy anonymous RLS policies remain active

Migration `001` creates permissive anonymous policies that allow all suppliers and document metadata to be read, plus broad anonymous insert/update behavior. Migration `054` adds a deny policy, but permissive RLS policies are combined with OR; the earlier allow policies still win. Migration `057` does not drop those legacy policy names.

Before any client uses the database directly, explicitly remove every legacy `anon`/public policy and recreate a complete policy matrix. Verify with anonymous API tests, not only SQL inspection.

### P0: The migration chain is not reproducible from the replacement repository root

The replacement has only migration `057`, which assumes `001`-`056` already exist. The legacy history contains duplicate migration numbers and migrations in two directories. A clean environment cannot be reliably reconstructed from the root project as-is.

Create a reviewed baseline/schema dump or import a single ordered legacy chain into `supabase/migrations`, then apply new migrations after it. Do not use filename order across the two legacy directories as an implicit production contract.

### P0: Privileged RPCs do not enforce the legacy workflow

`review_supplier_baas` currently:

- does not validate the supplier's current state or legal transition;
- allows approval/rejection without the required evaluation form;
- allows approval where required documents/category groups are absent if there are no active unverified rows;
- does not require a rejection or information-request reason;
- does not distinguish Procurement Officer from Manager permissions;
- can write an audit record even if the target supplier does not exist;
- does not create supplier notifications/email events.

`unsuspend_supplier_baas` restores directly to approved without checking expired/rejected/unverified documents or restoration evidence.

These rules belong in database RPCs/triggers for the BaaS architecture; hiding buttons in Svelte is not sufficient.

### P0: Document replacement cannot work reliably with the inherited uniqueness constraint

The legacy schema has `UNIQUE (supplier_id, document_type)`. The Svelte client archives the current row and then inserts a new row of the same type. Archiving does not bypass that unique constraint, so the insert fails after the file has already been uploaded, leaving an orphaned Storage object.

Implement replacement atomically in a secured RPC. Either update the existing metadata while preserving history in a separate version table, or replace the full unique constraint with a partial unique index on active rows and perform archive/insert/link in one transaction.

### P0: Registration/submission business rules are incomplete

- Local/foreign director ID document requirements are missing from the Svelte document set and submission RPC.
- Category-specific mandatory certification groups are not enforced.
- Farmer-specific online form/data is absent.
- Only one key person and one trade reference are captured.
- Draft autosave/resume is absent.
- Registration is a multi-write operation without a database transaction/compensation for related-data failure.
- Client-side completion is based on a simplified constant list, not a server-owned requirements result.

The database must be the single source of truth for required documents and submission readiness.

## 6. Important security and correctness gaps

### P1 security

- The auth callback accepts any value beginning with `/`; a value beginning `//` can become a protocol-relative redirect. Restrict `next` to a known internal route allowlist.
- Admin Storage policies allow admins to read but not upload/update/delete, blocking future evaluation/suspension evidence workflows.
- Current direct table writes are not comprehensively audited; profile edits, messages, submission, uploads/replacements/deletes, registration, login/logout, and exports do not meet the legacy audit requirement.
- Supabase audit rows created by RPCs omit client IP and user agent.
- Login rate limiting, lockout behavior, session timeout UX, leaked-password protection verification, and admin self-service password change are not implemented in the app.
- The admin-create form is visible to every admin even though the server action rejects non-System Admin users. Navigation/actions should reflect role permissions as well as enforcing them server-side.
- Admin-led vendor creation returns a plaintext temporary password in the UI. Prefer an invite/recovery flow with forced setup.

### P1 correctness/operations

- Dashboard/report totals are computed from capped row lists (500/1,000), so counts become wrong as data grows.
- Supplier search is client-side and unpaginated.
- The notification Edge Function must be explicitly called with a custom payload; current RPCs/triggers do not call it. It therefore does not reproduce legacy event delivery.
- Message read flags and thread timestamps/unread counters are not consistently updated by the new UI.
- Admin document rejection has no comments input, and verification cannot confirm/correct expiry dates.
- Profile update sends every allowed field, including unchanged/empty normalization, and approved suppliers get one large approval request rather than legacy direct-versus-sensitive separation.
- Profile-related tables are read-only under `057`, so a future complete draft/profile UI cannot update categories, people, references, or farmer data without new RPCs.
- No deployment adapter is selected explicitly; `adapter-auto` is not a production hosting decision.
- No local Supabase `config.toml`, seed, generated database types, or environment validation exists.

## 7. Recommended target architecture

Keep the selected SvelteKit + Supabase stack, with these boundaries:

- **SvelteKit server actions/load functions**: session-aware orchestration, form validation, service-role-only invitation/account administration, safe downloads/exports where appropriate.
- **Supabase Auth**: identity, invitations, password recovery, email confirmation, session management.
- **RLS**: ownership/read boundaries only; deny anonymous access by default.
- **Security-definer RPCs**: every multi-row or privileged workflow—registration finalization, draft save, submit, document replacement/verification, review, profile change, suspension/restoration, account administration.
- **Database triggers/outbox table**: immutable timeline/audit entries and notification events created in the same transaction as the business change.
- **Edge Functions/cron**: deliver outbox email, create scheduled expiry events, retry failed delivery, and record delivery state.
- **Supabase Storage**: private objects; path authorization tied to supplier ownership; admin evidence paths explicitly supported.
- **Database views/RPC aggregates**: paginated supplier search and accurate uncapped dashboard/report KPIs.

Avoid treating direct browser CRUD as a substitute for business workflows. Direct reads under RLS are appropriate; state transitions and multi-table writes need transactional database APIs.

## 8. Phased delivery plan

### Phase 0: Safety and reproducibility

1. Freeze the intended legacy migration order and capture the actual production schema.
2. Add a clean, reproducible Supabase baseline plus seeds/test fixtures.
3. Replace all RLS policies with an explicit anon/vendor/officer/manager/system-admin matrix.
4. Generate typed Supabase database definitions and remove `any` from core workflow data.
5. Add environment validation and choose the production SvelteKit adapter.
6. Add automated RLS and RPC tests before expanding UI work.

Exit gate: anonymous access tests fail closed; one clean local/test database can be created from source.

### Phase 1: Correct onboarding and document core

1. Make document requirements database-owned: supplier-type statutory sets plus per-category mandatory/preferred groups.
2. Build transactional vendor registration/draft RPCs for supplier, categories, people, references, farmer form, and ESG/size derivation.
3. Restore autosave/resume and support up to three directors/one farmer contact and one-to-five references.
4. Add complete local/foreign/farmer document UX and expiry validation.
5. Implement atomic document replace/version, object cleanup, and upload audit/outbox events.
6. Harden submission RPC to validate profile, people, references, farmer form, statutory files, category groups, and legal source state.

Exit gate: all supplier acceptance scenarios pass for local, foreign, farmer, `OTHER`, resume, replace, and submit.

### Phase 2: Procurement review parity

1. Implement server-side role permissions and valid transition rules.
2. Add evaluation form upload/status and require it for approval/rejection.
3. Complete document verification comments and expiry correction.
4. Build full supplier detail: profile, categories/compliance, farmer data, people, references, files/versions, messages, timeline, and audit.
5. Complete request-more-info, reason requirements, deletion/retention decision, bulk actions, and admin-led full registration.
6. Implement suspension evidence and compliance-aware restoration.

Exit gate: no illegal transition can be produced through browser, REST, or direct RPC calls.

### Phase 3: Vendor lifecycle and communication

1. Restore field-sensitive profile updates and complete people/reference/category/farmer editing.
2. Complete message categories, priorities, unread/read, archive/reopen, admin-created and bulk threads.
3. Create transactionally reliable notification outbox events for all required business actions.
4. Add vendor application/activity timeline, category access/compliance, expiry alerts, and acknowledgement.
5. Complete account settings, change password, invitation/first-password experience, and role-aware redirect behavior.

Exit gate: vendor and procurement see consistent messages, notifications, and timelines for every tested workflow.

### Phase 4: Automation, analytics, and reporting

1. Schedule expiry detection, compliance-required transition, suspension, restoration evaluation, alerts, and retries.
2. Reuse/migrate category-compliance and ESG calculations into authoritative database functions/views.
3. Implement accurate uncapped dashboard aggregates and server-paginated search.
4. Restore report filters/previews and branded Excel/PDF exports.
5. Restore expiry, audit, sustainability, and supplier reports with export audit events.

Exit gate: aggregate results reconcile with SQL truth sets and scheduled jobs are idempotent.

### Phase 5: Cutover hardening

1. Add Playwright E2E tests, database integration tests, RLS abuse tests, and RPC transition tests.
2. Exercise auth-link invitations and S3-to-Storage reconciliation with dry-run reports.
3. Verify object counts/checksums and identify orphaned/missing files.
4. Run accessibility, responsive, performance, rate-limit, session-expiry, and email-delivery testing.
5. Rehearse backup, deployment, rollback, and FastAPI dual-run window.

Exit gate: automated acceptance suite passes against a production-like clone and rollback has been rehearsed.

## 9. Suggested first implementation sprint

The first coding sprint should not start with additional dashboard pages. It should produce the safe platform contract:

1. `058_rls_policy_reset.sql`: remove legacy policies and implement/test the complete role matrix.
2. `059_workflow_hardening.sql`: valid transitions, manager permissions, evaluation requirement, mandatory reasons, target existence, compliance-aware restoration.
3. `060_document_versions.sql`: transactional replace/version RPC and Storage cleanup contract.
4. Database-owned requirements functions for supplier type/category and submission validation.
5. Test harness for anonymous isolation, cross-supplier isolation, each admin role, invalid transitions, and document replacement.
6. Then rebuild registration against those contracts.

This sequence reduces rework: the Svelte pages can be expanded against stable, tested database behavior instead of duplicating rules in components.

## 10. Verification status from this audit

- Static source and migration review: completed.
- Legacy workflow/page/API/data-model mapping: completed.
- Replacement route/RPC/RLS/Storage/auth comparison: completed.
- `npm run check`: attempted. With no local environment values, Svelte's static environment modules reported missing exports; the sandbox also prevented Vite from resolving a parent path. A rerun with placeholder variables outside the sandbox did not complete and was stopped. Therefore a clean type-check/build is **not yet proven** by this audit.
- Live Supabase behavior: not tested because no project credentials or local Supabase configuration were supplied.
- No production data or external service was changed.

