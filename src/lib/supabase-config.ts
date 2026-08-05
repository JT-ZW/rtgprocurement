import { env } from '$env/dynamic/public';

export function getPublicSupabaseConfig() {
  const url = env.PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured. Add PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY to the root .env file, then restart the development server.'
    );
  }

  return { url, anonKey };
}
