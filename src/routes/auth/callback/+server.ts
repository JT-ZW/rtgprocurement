import { redirect } from '@sveltejs/kit';

export const GET = async ({ url, locals }) => {
  const code = url.searchParams.get('code');
  const requestedNext = url.searchParams.get('next') || '/reset-password';
  const allowedNext = new Set(['/reset-password', '/reset-password?portal=vendor', '/reset-password?portal=admin', '/vendor/dashboard', '/admin/dashboard', '/register?step=2']);
  const next = allowedNext.has(requestedNext) ? requestedNext : '/reset-password';
  if (code) {
    const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const login = requestedNext.includes('portal=admin') ? '/admin/login' : '/vendor/login';
      throw redirect(303, `${login}?recovery=failed`);
    }
  }
  throw redirect(303, next);
};
