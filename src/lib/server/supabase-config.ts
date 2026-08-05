import { env } from '$env/dynamic/private';
import { getPublicSupabaseConfig } from '$lib/supabase-config';

export function getServiceSupabaseConfig() {
  const publicConfig = getPublicSupabaseConfig();
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!serviceRoleKey) {
    throw new Error(
      'Server-side Supabase administration is not configured. Add SUPABASE_SERVICE_ROLE_KEY to the root .env file, without a PUBLIC_ prefix, then restart the server.'
    );
  }

  return { ...publicConfig, serviceRoleKey };
}
