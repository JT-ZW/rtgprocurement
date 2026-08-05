import { sveltekit } from '@sveltejs/kit/vite';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const rootDirectory = process.cwd();
  const rootEnv = loadEnv(mode, rootDirectory, '');

  // During the migration period, local development can reuse the credentials
  // already configured for the legacy frontend/backend. A root .env always wins,
  // and production must provide the new variable names explicitly.
  if (mode === 'development') {
    const legacyFrontendEnv = loadEnv(mode, resolve(rootDirectory, 'procurement', 'frontend'), '');
    const legacyBackendEnv = loadEnv(mode, resolve(rootDirectory, 'procurement', 'backend'), '');

    process.env.PUBLIC_SUPABASE_URL ??=
      rootEnv.PUBLIC_SUPABASE_URL || legacyFrontendEnv.NEXT_PUBLIC_SUPABASE_URL;
    process.env.PUBLIC_SUPABASE_ANON_KEY ??=
      rootEnv.PUBLIC_SUPABASE_ANON_KEY || legacyFrontendEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY ??=
      rootEnv.SUPABASE_SERVICE_ROLE_KEY || legacyBackendEnv.SUPABASE_SERVICE_KEY;
  }

  return { plugins: [sveltekit()] };
});
