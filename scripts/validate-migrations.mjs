import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const migrationsDirectory = join(root, 'supabase', 'migrations');
const files = (await readdir(migrationsDirectory))
  .filter((file) => /^\d{3}_.+\.sql$/.test(file))
  .sort();

const expected = [
  '057_sveltekit_baas.sql',
  '058_security_policy_reset.sql',
  '059_document_requirements.sql',
  '060_workflow_hardening_and_document_versions.sql',
  '061_profile_change_workflow.sql',
  '062_profile_review_and_message_notifications.sql',
  '063_registration_consent_and_farmer_form.sql',
  '064_optional_postal_code.sql',
  '064_audit_details_compatibility.sql',
  '065_audit_user_type_default.sql',
  '066_enterprise_audit_normalization.sql',
  '067_document_upload_size_limit.sql',
  '068_encrypted_supplier_fields.sql',
  '069_compliance_job.sql',
  '070_preferred_certifications_and_custom_documents.sql',
  '071_registration_drafts.sql',
  '072_function_privileges_hardening.sql',
  '073_price_benchmarking.sql',
  '074_price_benchmark_workflows.sql',
  '075_price_benchmark_public_access_hardening.sql',
  '076_internal_function_execute_hardening.sql',
  '077_add_final_business_category_values.sql',
  '078_final_business_categories.sql',
  '079_admin_registration_and_hotel_price_hardening.sql',
  '080_price_tracker_role_and_audit.sql'
];

// These migrations intentionally run outside an explicit transaction because
// they contain ALTER TYPE ... ADD VALUE or independent DDL statements.
const nonTransactional = new Set([
  '070_preferred_certifications_and_custom_documents.sql',
  '071_registration_drafts.sql',
  '072_function_privileges_hardening.sql',
  '077_add_final_business_category_values.sql',
  '080_price_tracker_role_and_audit.sql'
]);

const failures = [];
const contents = new Map();

for (const name of expected) {
  if (!files.includes(name)) {
    failures.push(`Missing migration: ${name}`);
    continue;
  }

  const sql = await readFile(join(migrationsDirectory, name), 'utf8');
  contents.set(name, sql);
  if (!nonTransactional.has(name)) {
    if (!/^\s*(?:--[^\n]*\n)*\s*BEGIN;/i.test(sql)) {
      failures.push(`${name} must start in a transaction`);
    }
    if (!/COMMIT;\s*$/i.test(sql)) {
      failures.push(`${name} must end with COMMIT;`);
    }
  }
}

const requireSql = (migration, fragments) => {
  const sql = contents.get(migration) ?? '';
  for (const fragment of fragments) {
    if (!sql.includes(fragment)) {
      failures.push(`${migration} is missing required guard: ${fragment}`);
    }
  }
};

requireSql('058_security_policy_reset.sql', [
  'DROP POLICY IF EXISTS "Allow public to view suppliers"',
  'DROP POLICY IF EXISTS "Allow public to view documents"',
  'REVOKE ALL PRIVILEGES'
]);
requireSql('059_document_requirements.sql', [
  'document_requirement_groups',
  'document_requirement_options',
  'get_supplier_document_requirements_baas'
]);
requireSql('060_workflow_hardening_and_document_versions.sql', [
  'uq_documents_active_supplier_type',
  'REVOKE INSERT, UPDATE, DELETE ON public.documents FROM authenticated',
  'replace_supplier_document_baas',
  'supplier_requirements_complete_baas',
  'Unsupported supplier review decision',
  'Document decision must be VERIFIED or REJECTED'
]);
requireSql('061_profile_change_workflow.sql', [
  'REVOKE UPDATE ON public.suppliers FROM authenticated',
  'update_supplier_profile_baas'
]);
requireSql('062_profile_review_and_message_notifications.sql', [
  'review_profile_change_baas',
  'notify_new_message_baas'
]);
requireSql('063_registration_consent_and_farmer_form.sql', [
  'privacy_consent_at',
  'privacy_consent_version'
]);
requireSql('064_optional_postal_code.sql', [
  'ALTER COLUMN postal_code DROP NOT NULL'
]);
requireSql('064_audit_details_compatibility.sql', [
  'ADD COLUMN IF NOT EXISTS details JSONB'
]);
requireSql('065_audit_user_type_default.sql', [
  "ALTER COLUMN user_type SET DEFAULT 'admin'"
]);
requireSql('066_enterprise_audit_normalization.sql', [
  'normalize_audit_log_baas',
  'BEFORE INSERT OR UPDATE ON public.audit_logs',
  'ALTER COLUMN resource_type SET NOT NULL'
]);
requireSql('073_price_benchmarking.sql', [
  'price_benchmark_items',
  'price_benchmark_observations',
  'create_price_benchmark_item_baas',
  'record_price_benchmark_observation_baas'
]);
requireSql('074_price_benchmark_workflows.sql', [
  'price_benchmark_upload_batches',
  'price_benchmark_upload_lines',
  'price-quotations',
  'publish_price_benchmark_batch_baas'
]);
requireSql('075_price_benchmark_public_access_hardening.sql', [
  'FROM pg_policies',
  'REVOKE ALL PRIVILEGES ON public.price_benchmark_items FROM anon, public',
  'REVOKE ALL PRIVILEGES ON public.price_benchmark_observations FROM anon, public',
  'price_benchmark_items_admin_select',
  'price_benchmark_observations_admin_select'
]);
requireSql('076_internal_function_execute_hardening.sql', [
  'REVOKE EXECUTE ON FUNCTION public.current_admin_role() FROM PUBLIC, anon, authenticated',
  'REVOKE EXECUTE ON FUNCTION public.has_admin_role(TEXT[]) FROM PUBLIC, anon, authenticated',
  'REVOKE EXECUTE ON FUNCTION public.supplier_requirements_complete_baas(UUID) FROM PUBLIC, anon, authenticated'
]);
requireSql('070_preferred_certifications_and_custom_documents.sql', [
  'PREFERRED_CERTIFICATION',
  'add_supplier_custom_document_baas'
]);
requireSql('071_registration_drafts.sql', [
  'supplier_registration_drafts',
  'auth_user_id'
]);
requireSql('072_function_privileges_hardening.sql', [
  'REVOKE EXECUTE',
  'GRANT EXECUTE'
]);
requireSql('077_add_final_business_category_values.sql', [
  "ALTER TYPE public.business_category ADD VALUE IF NOT EXISTS 'SMALL_SCALE_FARMERS'",
  "ALTER TYPE public.business_category ADD VALUE IF NOT EXISTS 'INSURANCE_FINANCIAL_SERVICES'"
]);
requireSql('078_final_business_categories.sql', [
  'Final RTG business-category schedule',
  'SMALL_SCALE_FARMERS',
  'Carry the existing certification schedule forward',
  'PREFERRED_CERTIFICATION'
]);
requireSql('079_admin_registration_and_hotel_price_hardening.sql', [
  'TRAVEL_DESTINATION_SERVICES',
  'destination_property'
]);
requireSql('080_price_tracker_role_and_audit.sql', [
  "ALTER TYPE public.admin_role ADD VALUE IF NOT EXISTS 'PRICE_TRACKER'",
  'is_supplier_admin',
  'is_price_tracking_admin',
  'audit_vendor_mutation_baas',
  'price_benchmark_items_admin_select',
  'baas_audit_admin_select',
  'baas_admin_profiles_select'
]);

if (failures.length > 0) {
  console.error('Migration validation failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Validated ${expected.length} ordered SvelteKit/Supabase migrations and their critical guards.`);
}
