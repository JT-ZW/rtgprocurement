import { createBrowserClient } from '@supabase/ssr';
import { getPublicSupabaseConfig } from '$lib/supabase-config';

let client: ReturnType<typeof createBrowserClient> | undefined;

export function getSupabase() {
  const { url, anonKey } = getPublicSupabaseConfig();
  client ??= createBrowserClient(url, anonKey);
  return client;
}
