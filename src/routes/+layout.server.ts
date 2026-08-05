export const load = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return { user: null, role: null, profile: null };

  const [{ data: admin }, { data: supplier }] = await Promise.all([
    locals.supabase.from('admin_users').select('id,email,full_name,role,is_active').eq('auth_user_id', user.id).maybeSingle(),
    locals.supabase.from('suppliers').select('id,email,company_name,status').eq('auth_user_id', user.id).maybeSingle()
  ]);

  return {
    user: { id: user.id, email: user.email ?? null },
    role: admin ? admin.role : supplier ? 'VENDOR' : null,
    profile: admin ?? supplier ?? null
  };
};
