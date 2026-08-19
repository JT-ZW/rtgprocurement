export const load = async ({ locals, url }) => {
  const isPublicAuthPage = url.pathname === '/admin/login' || url.pathname === '/vendor/login' ||
    url.pathname.endsWith('/forgot-password') || url.pathname === '/reset-password';
  if (isPublicAuthPage) return { user: null, role: null, profile: null };

  const { user } = await locals.safeGetSession();
  if (!user) return { user: null, role: null, profile: null };

  const { data: admin } = await locals.supabase
    .from('admin_users').select('id,email,full_name,role,is_active').eq('auth_user_id', user.id).maybeSingle();
  const supplier = admin ? null : (await locals.supabase
    .from('suppliers').select('id,email,company_name,status').eq('auth_user_id', user.id).maybeSingle()).data;

  return {
    user: { id: user.id, email: user.email ?? null },
    role: admin ? admin.role : supplier ? 'VENDOR' : null,
    profile: admin ?? supplier ?? null
  };
};
