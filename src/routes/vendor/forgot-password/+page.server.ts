import { fail } from '@sveltejs/kit';
import { getTrustedAppOrigin } from '$lib/server/app-origin';
import { isEmail } from '$lib/server/validation';

export const actions = {
  default: async ({ request, locals, url }) => {
    const form = await request.formData();
    const email = String(form.get('email') || '').trim().toLowerCase();
    if (!isEmail(email)) return fail(400, { message: 'Enter a valid email address.' });
    const portal = url.pathname.startsWith('/admin/') ? 'admin' : 'vendor';
    const next = `/reset-password?portal=${portal}`;
    const redirectTo = `${getTrustedAppOrigin(url.origin)}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await locals.supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) return fail(400, { message: /rate limit/i.test(error.message) ? 'Too many reset emails have been requested recently. Please wait a few minutes and try again.' : error.message });
    return { success: true, message: 'If the account exists, a secure password reset link has been sent.' };
  }
};
