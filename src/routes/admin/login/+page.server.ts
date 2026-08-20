import { fail, redirect } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { getServiceSupabaseConfig } from '$lib/server/supabase-config';

export const actions = {
  default: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') || '').trim().toLowerCase();
    const password = String(form.get('password') || '');
    if (!email || !password) return fail(400, { message: 'Enter your email address and password.', email });

    let data: Awaited<ReturnType<typeof locals.supabase.auth.signInWithPassword>>['data'];
    let error: Awaited<ReturnType<typeof locals.supabase.auth.signInWithPassword>>['error'];
    try {
      ({ data, error } = await locals.supabase.auth.signInWithPassword({ email, password }));
    } catch {
      return fail(503, { message: 'The sign-in service did not respond. Please try again.', email });
    }
    if (error || !data.user) return fail(400, { message: 'The email or password is incorrect.', email });

    const { data: admin } = await locals.supabase
      .from('admin_users').select('id,is_active,role').eq('auth_user_id', data.user.id).maybeSingle();
    if (!admin?.is_active) {
      await locals.supabase.auth.signOut();
      return fail(403, { message: 'This account does not have active administration access.', email });
    }
    // Authentication is complete at this point. Do not hold the redirect open
    // for audit bookkeeping or a slow service-role connection.
    void (async () => {
      try {
        const { url, serviceRoleKey } = getServiceSupabaseConfig();
        const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
        await Promise.all([
          service.from('admin_users').update({ last_login: new Date().toISOString() }).eq('id', admin.id),
          service.from('audit_logs').insert({
            user_type: 'admin', admin_id: admin.id, admin_email: email, user_email: email,
            action: 'ADMIN_LOGIN', action_description: 'Administrator signed in successfully.',
            resource_type: 'admin_user', resource_id: admin.id, resource_name: email,
            target_type: 'admin_user', target_id: admin.id,
            metadata: { authentication_provider: 'supabase' }
          })
        ]);
      } catch (bookkeepingError) {
        console.error('Could not record administrator login bookkeeping', bookkeepingError);
      }
    })();
    throw redirect(303, admin.role === 'PRICE_TRACKER' ? '/admin/price-tracking' : '/admin/dashboard');
  }
};
