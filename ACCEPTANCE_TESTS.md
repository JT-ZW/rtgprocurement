# Migration acceptance tests

Run these against a disposable or staging Supabase project after applying
migrations 057-062 in order. Start with `npm test` and `npm run build` locally.

## Supplier

- Create a local, foreign, and small-scale farmer registration.
- Sign in and sign out with Supabase Auth.
- Edit an incomplete profile directly.
- Submit a change request for an approved profile.
- Upload PDF/JPG/PNG files; reject a file above 20 MB.
- Replace a document and confirm the previous version is archived.
- Submit only after all supplier-type mandatory documents are present.
- Confirm category-specific mandatory alternatives are enforced as one
  requirement group (for example, an NSSA certificate or clearance letter).
- Confirm a missing expiry date blocks upload/verification where the configured
  document requirement requires one.
- View timeline, expiry dates, and suspension/compliance messages.
- Create a message thread and reply to procurement.

## Procurement

- Sign in with each internal role.
- View dashboard counts, supplier filtering, and supplier detail.
- Verify and reject documents.
- Start review, request information, approve, and reject applications.
- Confirm only a Procurement Manager or System Administrator can make supplier
  lifecycle decisions and review profile changes.
- Confirm an evaluation PDF is required before approval or rejection.
- Confirm approval is blocked while an active document is unverified.
- Suspend and restore an approved supplier.
- Approve/reject a profile change and confirm approved values are applied.
- Create a supplier on behalf of a vendor.
- Confirm admin-led creation always starts as `INCOMPLETE`, sends an invitation,
  and cannot bypass people/reference/document submission requirements.
- Create an internal user as a System Administrator.
- Export the supplier report and verify audit entries.

## Security

- Anonymous users cannot read any supplier table or private object.
- Inspect the effective policies after migration 058 and confirm none of the six
  legacy `Allow public ...` policies remains installed.
- A vendor cannot read or change another supplier's data or files.
- A vendor cannot bypass profile-change approval by updating sensitive supplier
  fields directly.
- Direct authenticated inserts, updates, and deletes on `documents` fail; the
  transactional document RPCs remain usable by the correct owner/admin.
- A vendor cannot change status, verification, review, or ownership columns.
- A procurement user can read all supplier records but privileged changes go through audited RPCs.
- The service-role key is absent from browser bundles and public environment variables.
