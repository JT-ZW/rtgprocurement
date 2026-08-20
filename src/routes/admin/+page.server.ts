import { redirect } from '@sveltejs/kit';

export const load = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (user) {
    const { data: admin } = await locals.supabase
      .from('admin_users')
      .select('role,is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle();
    if (admin?.is_active && admin.role === 'PRICE_TRACKER') {
      throw redirect(303, '/admin/price-tracking');
    }
  }
  throw redirect(303, '/admin/dashboard');
};
