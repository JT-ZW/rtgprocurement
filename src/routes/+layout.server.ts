export const load = async ({ locals, url }) => {
  const isPublicAuthPage = url.pathname === '/admin/login' || url.pathname === '/vendor/login' ||
    url.pathname.endsWith('/forgot-password') || url.pathname === '/reset-password';
  if (isPublicAuthPage) return { user: null, role: null, profile: null };

  const { user, admin, supplier } = await locals.getIdentity();
  if (!user) return { user: null, role: null, profile: null };

  return {
    user: { id: user.id, email: user.email ?? null },
    role: admin ? admin.role : supplier ? 'VENDOR' : null,
    profile: admin ?? supplier ?? null
  };
};
