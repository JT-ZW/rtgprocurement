import { createClient } from '@supabase/supabase-js';

const apply = process.argv.includes('--apply');
const url = process.env.PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const redirectTo = process.env.AUTH_REDIRECT_URL;

if (!url || !serviceKey) {
  console.error('Set PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running this script.');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const [{ data: suppliers, error: supplierError }, { data: admins, error: adminError }] = await Promise.all([
  supabase.from('suppliers').select('id,email,company_name').is('auth_user_id', null),
  supabase.from('admin_users').select('id,email,full_name,role').is('auth_user_id', null)
]);

if (supplierError || adminError) {
  console.error(supplierError?.message || adminError?.message);
  process.exit(1);
}

const records = [
  ...(suppliers || []).map((row) => ({ ...row, table: 'suppliers', role: 'VENDOR', name: row.company_name })),
  ...(admins || []).map((row) => ({ ...row, table: 'admin_users', name: row.full_name }))
];

console.log(`${records.length} existing accounts require Supabase Auth links.`);
if (!apply) {
  console.log('Dry run only. Re-run with --apply to send Supabase invitation emails and link the resulting user IDs.');
  process.exit(0);
}

let linked = 0;
let failed = 0;
for (const record of records) {
  const { data, error } = await supabase.auth.admin.inviteUserByEmail(record.email, {
    data: { role: record.role, display_name: record.name },
    ...(redirectTo ? { redirectTo } : {})
  });
  if (error || !data.user) {
    console.error(`FAILED ${record.email}: ${error?.message || 'No user returned'}`);
    failed += 1;
    continue;
  }
  const { error: linkError } = await supabase
    .from(record.table)
    .update({ auth_user_id: data.user.id, password_hash: 'SUPABASE_AUTH' })
    .eq('id', record.id);
  if (linkError) {
    console.error(`FAILED LINK ${record.email}: ${linkError.message}`);
    failed += 1;
  } else {
    console.log(`LINKED ${record.email}`);
    linked += 1;
  }
}

console.log(`Complete: ${linked} linked, ${failed} failed.`);
if (failed) process.exitCode = 1;
