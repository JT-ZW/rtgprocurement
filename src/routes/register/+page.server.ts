import { getServiceSupabaseConfig } from '$lib/server/supabase-config';
import { createClient } from '@supabase/supabase-js';
import { fail, redirect } from '@sveltejs/kit';
import { isEmail, isHttpUrl, normalizeWebsite, passwordPolicyError } from '$lib/server/validation';
import { businessCategories } from '$lib/constants';
import { getTrustedAppOrigin } from '$lib/server/app-origin';
import { tryEncryptField } from '$lib/server/crypto';
import { applicationSubmittedTemplate, sendTransactionalEmail } from '$lib/server/mailer';

const CONSENT_VERSION = '2026-08-03-v1';
const text = (form: FormData, key: string) => String(form.get(key) || '').trim();
const optional = (form: FormData, key: string) => text(form, key) || null;
const validCategories = new Set<string>(businessCategories.map(([key]) => key));

function registrationError(message?: string) {
  const detail = message || 'Could not save the supplier registration.';
  if (/auth_user_id|privacy_consent|schema cache|get_supplier_document_requirements_baas|relation .* does not exist/i.test(detail)) {
    return 'The supplier database has not been upgraded for the new registration workflow. Apply Supabase migrations 057 through 064, then retry. Your entries remain saved on this device.';
  }
  return detail;
}

function indexedRows(form: FormData, prefix: string, fields: string[], maximum: number) {
  const rows: Record<string, string>[] = [];
  for (let index = 0; index < maximum; index += 1) {
    const row = Object.fromEntries(fields.map((field) => [field, text(form, `${prefix}[${index}].${field}`)]));
    if (Object.values(row).some(Boolean)) rows.push(row);
  }
  return rows;
}

export const load = async ({ locals, url }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return { hasAccount: false, accountId: null, accountEmail: null, supplier: null, requirements: [], documents: [], categories: [], draft: null };

  const { data: supplier } = await locals.supabase
    .from('suppliers').select('*').eq('auth_user_id', user.id).maybeSingle();
  if (!supplier) {
    const { data: draft } = await locals.supabase.from('supplier_registration_drafts').select('payload,step,updated_at').eq('auth_user_id', user.id).maybeSingle();
    return { hasAccount: true, accountId: user.id, accountEmail: user.email ?? null, supplier: null, requirements: [], documents: [], categories: [], draft };
  }

  const [{ data: requirements }, { data: documents }, { data: categories }] = await Promise.all([
    locals.supabase.rpc('get_supplier_document_requirements_baas', { p_supplier_id: supplier.id }),
    locals.supabase.from('documents').select('*').eq('supplier_id', supplier.id).eq('is_archived', false).order('uploaded_at', { ascending: false }),
    locals.supabase.from('supplier_categories').select('category').eq('supplier_id', supplier.id)
  ]);
  return {
    hasAccount: true,
    accountId: user.id,
    accountEmail: user.email ?? supplier.email,
    supplier,
    requirements: requirements || [],
    documents: documents || [],
    categories: categories || [], draft: null
  };
};

export const actions = {
  createAccount: async ({ request, locals, url }) => {
    const form = await request.formData();
    const email = text(form, 'email').toLowerCase();
    const password = text(form, 'password');
    const confirmation = text(form, 'confirm_password');
    if (text(form, 'consent') !== 'yes') {
      return fail(400, { message: 'Privacy consent is required before creating an account.', stage: 'account' });
    }
    if (!isEmail(email)) {
      return fail(400, { message: 'Enter a valid business email address.', stage: 'account' });
    }
    const passwordError = passwordPolicyError(password);
    if (passwordError) return fail(400, { message: passwordError, stage: 'account' });
    if (password !== confirmation) return fail(400, { message: 'Passwords do not match.', stage: 'account' });

    const { data: existingLogin } = await locals.supabase.auth.signInWithPassword({ email, password });
    if (existingLogin.user) {
      const { data: existingSupplier } = await locals.supabase.from('suppliers').select('id,status').eq('auth_user_id', existingLogin.user.id).maybeSingle();
      if (!existingSupplier) throw redirect(303, '/register?step=2');
      throw redirect(303, ['INCOMPLETE', 'NEED_MORE_INFO'].includes(existingSupplier.status) ? '/register?step=4' : '/vendor/dashboard');
    }

    const consentAt = new Date().toISOString();
    const { data: created, error: authError } = await locals.supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${getTrustedAppOrigin(url.origin)}/auth/callback?next=${encodeURIComponent('/register?step=2')}`,
        data: { role: 'VENDOR', privacy_consent_at: consentAt, privacy_consent_version: CONSENT_VERSION }
      }
    });
    if (authError || !created.user) {
      const authMessage = authError?.message || 'Could not create your account.';
      return fail(400, {
        message: /rate limit/i.test(authMessage)
          ? 'Too many account emails have been requested recently. Please wait a few minutes and try again.'
          : authMessage.toLowerCase().includes('registered')
          ? 'An account already exists for this email. Sign in to resume registration.'
          : authMessage,
        stage: 'account'
      });
    }
    if (!created.session) return { success: true, verificationPending: true, message: 'Check your email and follow the secure verification link. After verification, sign in to continue your registration.', stage: 'account' };
    throw redirect(303, '/register?step=2');
  },

  saveDraft: async ({ request, locals }) => {
    const form = await request.formData();
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { message: 'Sign in to save your application.', stage: 'account' });
    const payload: Record<string, string | string[]> = {};
    for (const [key, value] of form.entries()) {
      if (typeof value !== 'string' || key === 'password' || key === 'confirm_password') continue;
      const current = payload[key];
      payload[key] = current === undefined ? value : Array.isArray(current) ? [...current, value] : [current, value];
    }
    const step = Math.min(4, Math.max(1, Number(form.get('draft_step') || 2)));
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await admin.from('supplier_registration_drafts').upsert({ auth_user_id: user.id, payload, step, updated_at: new Date().toISOString() }, { onConflict: 'auth_user_id' });
    if (error) return fail(400, { message: 'We could not save your online draft. Please try again.', stage: 'details' });
    return { success: true, message: 'Application saved securely to your account.', stage: 'details' };
  },

  saveRegistration: async ({ request, locals }) => {
    const form = await request.formData();
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { message: 'Create your account first, then continue with registration.', stage: 'account' });

    const { data: existingSupplier } = await locals.supabase.from('suppliers').select('id').eq('auth_user_id', user.id).maybeSingle();
    if (existingSupplier) throw redirect(303, '/register?step=4');

    const country = text(form, 'country');
    const isFarmer = text(form, 'is_farmer') === 'yes';
    const isZimbabwe = ['zimbabwe', 'zw'].includes(country.toLowerCase());
    const categories = isFarmer ? ['FRESH_FARM_PRODUCE'] : [...new Set(form.getAll('categories').map(String))].slice(0, 6);
    const directors = indexedRows(form, 'directors', ['full_name', 'gender', 'date_of_birth'], 3);
    const references = indexedRows(form, 'references', [
      'company_name', 'contact_person_name', 'email', 'phone', 'relationship', 'service_product',
      'contract_start_date', 'contract_end_date', 'annual_spend', 'permission_granted'
    ], 5);

    const requiredFields: [string, string][] = [
      ['company_name', 'Company Name'], ['contact_person_name', 'Contact Person Name'],
      ['contact_person_title', 'Contact Person Title'], ['phone', 'Phone'],
      ['street_address', 'Street Address'], ['city', 'City / Town'],
      ['state_province', 'Province / State'], ['country', 'Country']
    ];
    const missingFields = requiredFields.filter(([key]) => !text(form, key)).map(([, label]) => label);
    if (!categories.length) missingFields.push('Business Category');
    if (missingFields.length) return fail(400, { message: `Please complete: ${missingFields.join(', ')}.`, stage: 'details' });
    if (categories.some((category) => !validCategories.has(category))) return fail(400, { message: 'Choose only recognised RTG business categories.', stage: 'details' });
    if (isFarmer && !isZimbabwe) return fail(400, { message: 'Small-scale farmer registration is available only for Zimbabwean suppliers.' });
    if (!isFarmer && (!text(form, 'registration_number') || !text(form, 'tax_id'))) return fail(400, { message: 'Formal suppliers must provide a registration number and tax ID.' });
    if (!isFarmer && !/^\d+$/.test(text(form, 'tax_id'))) return fail(400, { message: isZimbabwe ? 'ZIMRA Tax Identification Number must contain exactly 10 digits.' : 'Tax Identification Number must contain numbers only.', stage: 'details' });
    if (!isFarmer && isZimbabwe && !/^\d{10}$/.test(text(form, 'tax_id'))) return fail(400, { message: 'ZIMRA Tax Identification Number must contain exactly 10 digits.', stage: 'details' });
    if (categories.includes('OTHER') && text(form, 'other_category_name').length < 2) return fail(400, { message: 'Describe the products or services covered by the Other category.' });
    if (directors.length < 1) return fail(400, { message: isFarmer ? 'Complete the farmer contact details.' : 'Add at least one director.', stage: 'details' });
    const invalidDirector = directors.findIndex((person) => !person.full_name || !person.gender || !person.date_of_birth);
    if (invalidDirector >= 0) return fail(400, { message: `${isFarmer ? 'Farmer contact' : `Director ${invalidDirector + 1}`} requires a full name, gender, and date of birth.`, stage: 'details' });
    if (references.length < 1) return fail(400, { message: 'Add at least one trade reference.', stage: 'details' });
    const invalidReference = references.findIndex((reference) => !reference.company_name || !reference.contact_person_name || !/^\S+@\S+\.\S+$/.test(reference.email) || !reference.phone || !reference.relationship || reference.permission_granted !== 'yes');
    if (invalidReference >= 0) {
      return fail(400, { message: `Complete all mandatory fields and contact permission for Trade Reference ${invalidReference + 1}.`, stage: 'details' });
    }
    const partialDates = references.findIndex((reference) => Boolean(reference.contract_start_date) !== Boolean(reference.contract_end_date));
    if (partialDates >= 0) return fail(400, { message: `Provide both contract start and end dates for Trade Reference ${partialDates + 1}, or leave both blank.`, stage: 'details' });
    const invalidDates = references.findIndex((reference) => reference.contract_start_date && reference.contract_end_date && reference.contract_end_date < reference.contract_start_date);
    if (invalidDates >= 0) {
      return fail(400, { message: `Trade Reference ${invalidDates + 1}: the contract end date cannot be before the start date.`, stage: 'details' });
    }
    if (isFarmer && (!text(form, 'farming_activity') || !text(form, 'produce_types') || !text(form, 'land_proof_type'))) {
      return fail(400, { message: 'Complete the farmer activity, produce, and land-proof details.' });
    }
    if (!isHttpUrl(text(form, 'website'))) return fail(400, { message: 'Website must be a valid web address (for example, www.rtgafrica.com).', stage: 'details' });

    const yearsInBusiness = Number(text(form, 'years_in_business'));
    const employeeCount = Number(text(form, 'employee_count'));
    if (!Number.isFinite(yearsInBusiness) || yearsInBusiness < 0) return fail(400, { message: 'Years in business must be zero or greater.' });
    if (!Number.isFinite(employeeCount) || employeeCount < 0) return fail(400, { message: 'Number of employees must be zero or greater.' });

    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const email = (user.email || '').toLowerCase();
    const { data: supplier, error: supplierError } = await admin.from('suppliers').insert({
      auth_user_id: user.id,
      company_name: text(form, 'company_name'),
      business_category: categories[0],
      other_category_name: categories.includes('OTHER') ? text(form, 'other_category_name') : null,
      registration_number: optional(form, 'registration_number'),
      tax_id: optional(form, 'tax_id'),
      years_in_business: yearsInBusiness,
      website: normalizeWebsite(text(form, 'website')),
      employee_count: employeeCount,
      business_size: employeeCount < 10 ? 'SMALL' : employeeCount <= 50 ? 'MEDIUM' : 'LARGE',
      is_small_scale_farmer: isFarmer,
      contact_person_name: text(form, 'contact_person_name'),
      contact_person_title: text(form, 'contact_person_title'),
      email,
      phone: text(form, 'phone'),
      street_address: text(form, 'street_address'),
      city: text(form, 'city'),
      state_province: text(form, 'state_province'),
      // Postal code is optional (and hidden for Zimbabwe). The legacy column
      // historically rejected NULL, so use an empty value until migration 064
      // makes the column nullable in Supabase.
      postal_code: text(form, 'postal_code'),
      country,
      status: 'INCOMPLETE',
      privacy_consent_at: user.user_metadata?.privacy_consent_at || new Date().toISOString(),
      privacy_consent_version: user.user_metadata?.privacy_consent_version || CONSENT_VERSION
      ,contact_person_name_encrypted: tryEncryptField(text(form, 'contact_person_name'))
      ,phone_encrypted: tryEncryptField(text(form, 'phone'))
      ,tax_id_encrypted: tryEncryptField(text(form, 'tax_id'))
      ,email_encrypted: tryEncryptField(email)
      ,encryption_key_version: tryEncryptField('v1') ? 'v1' : null
    }).select('id').single();
    if (supplierError || !supplier) return fail(400, { message: registrationError(supplierError?.message), stage: 'details' });

    const related = await Promise.all([
      admin.from('supplier_categories').insert(categories.map((category) => ({ supplier_id: supplier.id, category }))),
      admin.from('supplier_key_persons').insert(directors.map((person) => ({
        supplier_id: supplier.id, full_name: person.full_name, gender: person.gender,
        date_of_birth: person.date_of_birth, role: isFarmer ? 'CONTACT' : 'DIRECTOR'
      }))),
      admin.from('supplier_trade_references').insert(references.map((reference) => ({
        supplier_id: supplier.id, company_name: reference.company_name,
        contact_person_name: reference.contact_person_name, email: reference.email.toLowerCase(), phone: reference.phone,
        relationship: reference.relationship, service_product: reference.service_product || null,
        contract_start_date: reference.contract_start_date || null, contract_end_date: reference.contract_end_date || null,
        annual_spend: reference.annual_spend || null, permission_granted: true
      }))),
      ...(isFarmer ? [admin.from('farmer_application_forms').insert({
        supplier_id: supplier.id, contact_full_name: directors[0].full_name,
        id_number: optional(form, 'farmer_id_number'), gender: directors[0].gender,
        date_of_birth: directors[0].date_of_birth, farming_activity: text(form, 'farming_activity'),
        produce_types: text(form, 'produce_types'),
        estimated_land_size_ha: text(form, 'estimated_land_size_ha') ? Number(text(form, 'estimated_land_size_ha')) : null,
        years_farming: text(form, 'years_farming') ? Number(text(form, 'years_farming')) : null,
        land_proof_type: text(form, 'land_proof_type'), village_or_farm_name: optional(form, 'village_or_farm_name'),
        district: optional(form, 'district'), province: optional(form, 'farmer_province'),
        has_bank_account: text(form, 'has_bank_account') === 'yes', bank_name: optional(form, 'bank_name')
      })] : [])
    ]);
    const relatedError = related.find((result) => result.error)?.error;
    if (relatedError) {
      await admin.from('suppliers').delete().eq('id', supplier.id);
      return fail(400, { message: registrationError(`Could not save the supporting details: ${relatedError.message}`), stage: 'details' });
    }
    await admin.from('supplier_registration_drafts').delete().eq('auth_user_id', user.id);
    throw redirect(303, '/register?step=4');
  },

  startNew: async ({ locals }) => {
    // A new supplier application must begin with a new vendor account. Sign out
    // the current account but preserve its server-side application for later resume.
    const { error } = await locals.supabase.auth.signOut({ scope: 'local' });
    if (error) return fail(500, { message: 'We could not close the previous application session. Please try again.' });
    throw redirect(303, '/register?fresh=1');
  },

  submitApplication: async ({ locals, url }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { message: 'Sign in to submit your application.', stage: 'documents' });
    const { data: supplier } = await locals.supabase.from('suppliers').select('id').eq('auth_user_id', user.id).maybeSingle();
    if (!supplier) return fail(400, { message: 'Complete the registration form before submitting documents.', stage: 'documents' });
    const { error } = await locals.supabase.rpc('submit_supplier_application_baas', { p_supplier_id: supplier.id });
    if (error) return fail(400, { message: error.message, stage: 'documents' });
    const { data: submittedSupplier } = await locals.supabase.from('suppliers').select('company_name,email').eq('id', supplier.id).maybeSingle();
    if (submittedSupplier?.email) {
      const template = applicationSubmittedTemplate(submittedSupplier.company_name || 'your business', `${getTrustedAppOrigin(url.origin)}/vendor/dashboard`);
      try { await sendTransactionalEmail({ to: { email: submittedSupplier.email }, ...template }); } catch { /* email delivery must not undo a successful submission */ }
    }
    throw redirect(303, '/vendor/dashboard?submitted=1');
  }
};
