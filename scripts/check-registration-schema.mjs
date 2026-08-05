import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function parseEnv(source) {
  return Object.fromEntries(source.split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    return match ? [[match[1], match[2].replace(/^['"]|['"]$/g, '')]] : [];
  }));
}

async function loadEnvironment() {
  const sources = [];
  for (const path of ['.env', 'procurement/frontend/.env.local', 'procurement/backend/.env']) {
    if (existsSync(path)) sources.push(parseEnv(await readFile(path, 'utf8')));
  }
  const environment = Object.assign({}, ...sources, process.env);
  return {
    url: environment.PUBLIC_SUPABASE_URL || environment.NEXT_PUBLIC_SUPABASE_URL || environment.SUPABASE_URL,
    serviceKey: environment.SUPABASE_SERVICE_ROLE_KEY || environment.SUPABASE_SERVICE_KEY
  };
}

const { url, serviceKey } = await loadEnvironment();
if (!url || !serviceKey) throw new Error('Supabase URL and service-role key are not configured.');
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

const checks = [
  ['Supplier authentication and privacy columns', db.from('suppliers').select('id,auth_user_id,privacy_consent_at,privacy_consent_version').limit(1)],
  ['Document requirement groups', db.from('document_requirement_groups').select('id,group_code,supplier_type,category,is_mandatory').limit(1)],
  ['Document requirement options', db.from('document_requirement_options').select('id,group_id,document_type,requires_expiry').limit(1)],
  ['Multi-category supplier records', db.from('supplier_categories').select('supplier_id,category').limit(1)],
  ['Director records', db.from('supplier_key_persons').select('supplier_id,full_name,gender,date_of_birth,role').limit(1)],
  ['Trade-reference fields', db.from('supplier_trade_references').select('supplier_id,company_name,contact_person_name,relationship,contract_start_date,contract_end_date,annual_spend,permission_granted').limit(1)]
];

let ready = true;
for (const [label, request] of checks) {
  const { error } = await request;
  if (error) {
    ready = false;
    console.log(`MISSING  ${label}: ${error.message}`);
  } else {
    console.log(`READY    ${label}`);
  }
}

if (!ready) {
  console.error('\nRegistration schema is incomplete. Apply Supabase migrations 057 through 063 in order.');
  process.exitCode = 1;
} else {
  console.log('\nRegistration schema is ready.');
}
