import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const targetEmail = (process.argv.find((arg) => arg.startsWith('--email='))?.split('=', 2)[1]
  || 'Jeffrey.Murungweni@rtg.co.zw').trim().toLowerCase();

function parseEnv(text) {
  return Object.fromEntries(text.split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    return match ? [[match[1], match[2].replace(/^['"]|['"]$/g, '')]] : [];
  }));
}

async function loadEnv() {
  const sources = [];
  if (existsSync('.env')) sources.push(parseEnv(await readFile('.env', 'utf8')));
  if (existsSync('procurement/frontend/.env.local')) {
    sources.push(parseEnv(await readFile('procurement/frontend/.env.local', 'utf8')));
  }
  if (existsSync('procurement/backend/.env')) {
    sources.push(parseEnv(await readFile('procurement/backend/.env', 'utf8')));
  }
  const merged = Object.assign({}, ...sources, process.env);
  return {
    url: merged.PUBLIC_SUPABASE_URL || merged.NEXT_PUBLIC_SUPABASE_URL || merged.SUPABASE_URL,
    serviceKey: merged.SUPABASE_SERVICE_ROLE_KEY || merged.SUPABASE_SERVICE_KEY
  };
}

const { url, serviceKey } = await loadEnv();
if (!url || !serviceKey) {
  throw new Error('Supabase URL/service key not found. Configure .env or the legacy backend .env first.');
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
const { data: users, error: usersError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (usersError) throw usersError;
const authUser = users.users.find((user) => user.email?.toLowerCase() === targetEmail);
if (!authUser) throw new Error(`No confirmed Supabase Auth user found for ${targetEmail}.`);

const { data: admins, error: adminsError } = await supabase
  .from('admin_users')
  .select('id,email,auth_user_id,is_active');
if (adminsError) {
  if (/auth_user_id/i.test(adminsError.message)) {
    throw new Error('The auth_user_id column is missing. Apply migrations 057-062 first.');
  }
  throw adminsError;
}

const targetRow = admins.find((admin) => admin.email?.toLowerCase() === targetEmail) || admins[0];
if (!targetRow) throw new Error('No admin_users row exists. Apply migrations 057-062 first.');

// Preserve existing IDs because audit_logs and other history tables reference them.
const { error: deactivateError } = await supabase
  .from('admin_users').update({ is_active: false }).neq('id', targetRow.id);
if (deactivateError) throw deactivateError;

const { error: promoteError } = await supabase.from('admin_users').update({
  email: targetEmail,
  auth_user_id: authUser.id,
  password_hash: 'SUPABASE_AUTH',
  full_name: 'Jeffrey Murungweni',
  role: 'SYSTEM_ADMIN',
  is_active: true,
  must_change_password: false,
  failed_login_attempts: 0,
  account_locked_until: null
}).eq('id', targetRow.id);
if (promoteError) throw promoteError;

console.log(`Promoted ${targetEmail} as the active SYSTEM_ADMIN.`);
console.log(`Deactivated ${Math.max(0, admins.length - 1)} other admin profile(s); audit history was preserved.`);
