# RTG Auth email templates

These branded HTML templates are intended for Supabase Auth's hosted email templates.

## Apply them

In the Supabase dashboard, open **Authentication → Email Templates** and paste the matching file into:

- **Confirm signup**: `confirm-signup.html`
- **Reset password**: `reset-password.html`
- **Invite user**: `invite-user.html`

Use these subjects:

- Confirm signup: `Confirm your RTG Supplier Portal email`
- Reset password: `Reset your RTG Supplier Portal password`
- Invite user: `Your RTG Supplier Portal invitation`

The templates use Supabase's supported `{{ .ConfirmationURL }}` and `{{ .Email }}` variables. Keep the confirmation URL unchanged so the existing callback and redirect flow continues to work.

For production delivery, configure a verified custom SMTP provider and disable provider link tracking for these authentication emails. Supabase Auth owns the verification and recovery links; the application only supplies the redirect destinations.
