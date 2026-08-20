import { fail } from '@sveltejs/kit';
import { getTrustedAppOrigin } from '$lib/server/app-origin';
import { isEmail } from '$lib/server/validation';
import { writeAuditEvent } from '$lib/server/audit';

export const actions = {
  default: async ({ request, locals, url }) => {
    const form = await request.formData();
    const email = String(form.get('email') || '').trim().toLowerCase();
    if (!isEmail(email)) return fail(400, { message: 'Enter a valid email address.' });
    const portal = url.pathname.startsWith('/admin/') ? 'admin' : 'vendor';
    const next = `/reset-password?portal=${portal}`;
    const redirectTo = `${getTrustedAppOrigin(url.origin)}/auth/callback?next=${encodeURIComponent(next)}`;
    let resetError: { message: string } | null = null;
    try {
      ({ error: resetError } = await locals.supabase.auth.resetPasswordForEmail(email, { redirectTo }));
    } catch {
      return fail(503, { message: 'The password-reset service is temporarily unavailable. Please wait a moment and try again.' });
    }
    const error = resetError;
    if (error) return fail(400, { message: /rate limit/i.test(error.message) ? 'Too many reset emails have been requested recently. Please wait a few minutes and try again.' : error.message });
    const actorType = portal === 'admin' ? 'admin' : 'vendor';
    void writeAuditEvent({ userType: actorType, userEmail: email, action: `${portal.toUpperCase()}_PASSWORD_RESET_REQUESTED`, description: `${portal === 'admin' ? 'Administrator' : 'Vendor'} password reset requested.`, resourceType: 'auth_user', resourceName: email });
    return { success: true, message: 'If the account exists, a secure password reset link has been sent.' };
  }
};
