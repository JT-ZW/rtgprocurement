import { fail, redirect } from '@sveltejs/kit';
import { isEmail } from '$lib/server/validation';
import { writeAuditEvent } from '$lib/server/audit';
import { getTrustedAppOrigin } from '$lib/server/app-origin';

export const actions = {
  login: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') || '').trim().toLowerCase();
    const password = String(form.get('password') || '');
    if (!email || !password) return fail(400, { message: 'Enter your email address and password.', email });

    const { data, error } = await locals.supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      if (error?.code === 'email_not_confirmed' || /email not confirmed/i.test(error?.message || '')) {
        return fail(400, {
          message: 'Your email address has not been verified yet. Resend the verification email below, then sign in again.',
          email,
          verificationRequired: true
        });
      }
      return fail(400, { message: 'The email or password is incorrect.', email });
    }

    const { data: supplier } = await locals.supabase
      .from('suppliers').select('id,status').eq('auth_user_id', data.user.id).maybeSingle();
    if (!supplier) {
      throw redirect(303, '/register?step=2');
    }
    void writeAuditEvent({ userType: 'vendor', supplierId: supplier.id, userEmail: email, action: 'VENDOR_LOGIN', description: 'Vendor signed in successfully.', resourceType: 'supplier', resourceId: supplier.id, resourceName: email, metadata: { authentication_provider: 'supabase' } });
    if (['INCOMPLETE', 'NEED_MORE_INFO'].includes(supplier.status)) throw redirect(303, '/register?step=4');
    throw redirect(303, '/vendor/dashboard');
  },

  resendVerification: async ({ request, locals, url }) => {
    const form = await request.formData();
    const email = String(form.get('email') || '').trim().toLowerCase();
    if (!isEmail(email)) return fail(400, { message: 'Enter a valid email address to resend verification.', email, verificationRequired: true });

    const { error } = await locals.supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${getTrustedAppOrigin(url.origin)}/auth/callback?next=${encodeURIComponent('/register?step=2')}` }
    });
    if (error) {
      return fail(400, {
        message: /not authorized/i.test(error.message)
          ? 'Supabase Auth is not currently configured to send verification emails to this address. Configure custom SMTP, then try again.'
          : /rate limit/i.test(error.message)
          ? 'Too many verification emails have been requested. Please wait a few minutes and try again.'
          : 'We could not send a new verification email right now. Check your inbox and spam folder, then try again shortly.',
        email,
        verificationRequired: true
      });
    }
    return { success: true, verificationSent: true, verificationRequired: true, email, message: 'A new verification email has been sent. Check your inbox and spam or junk folder.' };
  }
};
