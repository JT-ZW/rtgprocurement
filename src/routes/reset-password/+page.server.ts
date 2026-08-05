import { fail, redirect } from '@sveltejs/kit';
import { passwordPolicyError } from '$lib/server/validation';

export const load = async ({ locals, url }) => {
  const { user } = await locals.safeGetSession();
  const portal = url.searchParams.get('portal') === 'admin' ? 'admin' : 'vendor';
  if (!user) throw redirect(303, `/${portal}/login?recovery=expired`);
  return { portal };
};

export const actions = {
  default: async ({ request, locals, url }) => {
    const form = await request.formData();
    const password = String(form.get('password') || '');
    const confirm = String(form.get('confirm') || '');
    if (password !== confirm) return fail(400, { message: 'The passwords do not match.' });
    const passwordError = passwordPolicyError(password);
    if (passwordError) return fail(400, { message: passwordError });
    const { error } = await locals.supabase.auth.updateUser({ password });
    if (error) return fail(400, { message: error.message });
    const portal = url.searchParams.get('portal') === 'admin' ? 'admin' : 'vendor';
    await locals.supabase.auth.signOut({ scope: 'local' });
    throw redirect(303, `/${portal}/login?password=reset`);
  }
};
