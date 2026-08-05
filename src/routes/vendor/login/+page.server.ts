import { fail, redirect } from '@sveltejs/kit';

export const actions = {
  default: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') || '').trim().toLowerCase();
    const password = String(form.get('password') || '');
    if (!email || !password) return fail(400, { message: 'Enter your email address and password.', email });

    const { data, error } = await locals.supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) return fail(400, { message: 'The email or password is incorrect.', email });

    const { data: supplier } = await locals.supabase
      .from('suppliers').select('id,status').eq('auth_user_id', data.user.id).maybeSingle();
    if (!supplier) {
      throw redirect(303, '/register?step=2');
    }
    if (['INCOMPLETE', 'NEED_MORE_INFO'].includes(supplier.status)) throw redirect(303, '/register?step=4');
    throw redirect(303, '/vendor/dashboard');
  }
};
