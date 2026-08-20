import { getServiceSupabaseConfig } from '$lib/server/supabase-config';
import { createClient } from '@supabase/supabase-js';
import { error, fail, redirect } from '@sveltejs/kit';
import { ADMIN_ROLES, isEmail, passwordPolicyError } from '$lib/server/validation';
import { businessCategories, hotelProperties } from '$lib/constants';
import { getTrustedAppOrigin } from '$lib/server/app-origin';

async function requireAdmin(locals: App.Locals) {
  const { user, admin } = await locals.getIdentity();
  if (!user) throw redirect(303, '/admin/login');
  if (!admin?.is_active) throw redirect(303, '/admin/login');
  return { user, admin };
}

export const load = async ({ locals, params }) => {
  const { admin } = await requireAdmin(locals);
  const section = params.section || 'dashboard';
  if (admin.role === 'PRICE_TRACKER' && section !== 'price-tracking' && !section.startsWith('price-tracking/')) {
    throw error(403, 'Price Tracker access is limited to the Price Tracking module.');
  }
  if (section === 'users/admin' && admin.role !== 'SYSTEM_ADMIN') {
    throw error(403, 'System Administrator access required');
  }
  if (section === 'users/vendors' && !['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) {
    throw error(403, 'Procurement Manager access required');
  }
  const db = locals.supabase;
  let payload: Record<string, unknown> = {};

  if (section === 'dashboard') {
    const [{ data: suppliers }, { data: documents }, { data: changes }, { data: threads }] = await Promise.all([
      db.from('suppliers').select('id,company_name,email,business_category,status,country,city,created_at,submitted_at,reviewed_at,activity_status,business_size').order('created_at', { ascending: false }).limit(5000),
      db.from('documents').select('id,verification_status,expiry_date,is_archived,supplier_id,suppliers(status)').eq('is_archived', false).limit(5000),
      db.from('profile_change_requests').select('id,status').eq('status', 'PENDING').limit(1000),
      db.from('message_threads').select('id,is_archived,updated_at').eq('is_archived', false).order('updated_at', { ascending: false }).limit(200)
    ]);
    const all = suppliers || [];
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const approved = all.filter((supplier) => supplier.status === 'APPROVED');
    const pendingReview = all.filter((supplier) => supplier.status === 'SUBMITTED');
    const underReview = all.filter((supplier) => supplier.status === 'UNDER_REVIEW');
    const approvedThisMonth = approved.filter((supplier) => supplier.reviewed_at && new Date(supplier.reviewed_at) >= monthStart);
    const registrationsThisMonth = all.filter((supplier) => supplier.created_at && new Date(supplier.created_at) >= monthStart);
    const registrationsLastMonth = all.filter((supplier) => supplier.created_at && new Date(supplier.created_at) >= previousMonthStart && new Date(supplier.created_at) < monthStart);
    const approvedLastMonth = approved.filter((supplier) => supplier.reviewed_at && new Date(supplier.reviewed_at) >= previousMonthStart && new Date(supplier.reviewed_at) < monthStart);
    const reviewDurations = all.filter((supplier) => ['APPROVED', 'REJECTED'].includes(supplier.status) && supplier.submitted_at && supplier.reviewed_at).map((supplier) => (new Date(supplier.reviewed_at).getTime() - new Date(supplier.submitted_at).getTime()) / 86400000).filter((days) => Number.isFinite(days) && days >= 0);
    const expiry = { expired: 0, within30: 0, within60: 0, within90: 0 };
    for (const document of (documents || []) as any[]) {
      const supplierStatus = Array.isArray(document.suppliers) ? document.suppliers[0]?.status : document.suppliers?.status;
      if (supplierStatus !== 'APPROVED' || document.verification_status === 'REJECTED' || !document.expiry_date) continue;
      const days = (new Date(document.expiry_date).getTime() - now.getTime()) / 86400000;
      if (days < 0) expiry.expired += 1;
      else if (days <= 30) expiry.within30 += 1;
      else if (days <= 60) expiry.within60 += 1;
      else if (days <= 90) expiry.within90 += 1;
    }
    const trend = Array.from({ length: 6 }, (_, offset) => {
      const start = new Date(now.getFullYear(), now.getMonth() - (5 - offset), 1);
      const end = new Date(now.getFullYear(), now.getMonth() - (4 - offset), 1);
      const inRange = (date: string | null) => Boolean(date && new Date(date) >= start && new Date(date) < end);
      return { label: start.toLocaleDateString('en', { month: 'short' }), registrations: all.filter((s) => inRange(s.created_at)).length, approvals: approved.filter((s) => inRange(s.reviewed_at)).length, rejections: all.filter((s) => s.status === 'REJECTED' && inRange(s.reviewed_at)).length };
    });
    const weeklyTrend = Array.from({ length: 8 }, (_, offset) => {
      const end = new Date(now);
      end.setHours(0, 0, 0, 0);
      end.setDate(end.getDate() - (7 - offset) * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      const next = new Date(end);
      next.setDate(next.getDate() + 7);
      const inRange = (date: string | null) => Boolean(date && new Date(date) >= start && new Date(date) < next);
      return { label: start.toLocaleDateString('en', { day: 'numeric', month: 'short' }), registrations: all.filter((s) => inRange(s.created_at)).length, approvals: approved.filter((s) => inRange(s.reviewed_at)).length, rejections: all.filter((s) => s.status === 'REJECTED' && inRange(s.reviewed_at)).length };
    });
    const categoryCounts = new Map<string, number>();
    for (const supplier of approved) categoryCounts.set(supplier.business_category || 'OTHER', (categoryCounts.get(supplier.business_category || 'OTHER') || 0) + 1);
    const locationCounts = new Map<string, number>();
    const countryCounts = new Map<string, number>();
    for (const supplier of approved) {
      const location = supplier.city || supplier.country || 'Unknown';
      const country = supplier.country || 'Unknown';
      locationCounts.set(location, (locationCounts.get(location) || 0) + 1);
      countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
    }
    payload = { suppliers: all, documents: documents || [], changes: changes || [], threads: threads || [], dashboard: { totalApproved: approved.length, pendingReview: pendingReview.length, underReview: underReview.length, approvedThisMonth: approvedThisMonth.length, registrationsThisMonth: registrationsThisMonth.length, registrationsLastMonth: registrationsLastMonth.length, approvedLastMonth: approvedLastMonth.length, expiry, averageReviewDays: reviewDurations.length ? Math.round(reviewDurations.reduce((sum, days) => sum + days, 0) / reviewDurations.length * 10) / 10 : null, trend, weeklyTrend, categories: [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, count]) => ({ label, count })), locations: [...locationCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, count]) => ({ label, count })), countries: [...countryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, count]) => ({ label, count })) } };
  } else if (['suppliers', 'users/vendors', 'reports', 'sustainability', 'suspended'].includes(section)) {
    let query = db.from('suppliers').select('*').order('created_at', { ascending: false }).limit(1000);
    if (section === 'suspended') query = query.eq('status', 'SUSPENDED');
    const { data, error: queryError } = await query;
    if (queryError) throw error(500, queryError.message);
    let supplierRows = data || [];
    if (section === 'users/vendors') {
      const { url: serviceUrl, serviceRoleKey } = getServiceSupabaseConfig();
      const service = createClient(serviceUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
      const linkedVendorIds = new Set(supplierRows.map((supplier: any) => supplier.auth_user_id).filter(Boolean));
      const authVendors: any[] = [];
      for (let page = 1; page <= 100; page += 1) {
        const { data: authPage, error: authError } = await service.auth.admin.listUsers({ page, perPage: 1000 });
        if (authError) throw error(500, authError.message);
        for (const user of authPage.users || []) {
          if (user.user_metadata?.role === 'VENDOR' && !linkedVendorIds.has(user.id)) {
            authVendors.push({
              id: null,
              auth_user_id: user.id,
              company_name: 'Registration not started',
              business_category: null,
              email: user.email || '',
              city: null,
              country: null,
              status: 'INCOMPLETE',
              created_at: user.created_at,
              account_only: true
            });
          }
        }
        if (!authPage.nextPage) break;
      }
      supplierRows = [...supplierRows, ...authVendors].sort((a: any, b: any) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
    }
    if (section === 'sustainability' || section === 'reports') {
      const approved = supplierRows.filter((supplier: any) => supplier.status === 'APPROVED');
      const approvedIds = approved.map((supplier: any) => supplier.id);
      const [{ data: people }, { data: sustainabilityDocuments }, { data: requirementGroups }, { data: requirementOptions }] = await Promise.all([
        approvedIds.length ? db.from('supplier_key_persons').select('supplier_id,gender,date_of_birth').in('supplier_id', approvedIds) : Promise.resolve({ data: [] as any[] }),
        approvedIds.length ? db.from('documents').select('supplier_id,document_type,verification_status,expiry_date,file_name').in('supplier_id', approvedIds).eq('is_archived', false) : Promise.resolve({ data: [] as any[] }),
        db.from('document_requirement_groups').select('id,group_code,category,label,description,is_mandatory,requirement_level').eq('scope', 'CATEGORY').order('sort_order'),
        db.from('document_requirement_options').select('group_id,document_type,label')
      ]);
      const peopleBySupplier = new Map<string, any[]>();
      for (const person of people || []) peopleBySupplier.set(person.supplier_id, [...(peopleBySupplier.get(person.supplier_id) || []), person]);
      const documentsBySupplier = new Map<string, any[]>();
      for (const document of sustainabilityDocuments || []) documentsBySupplier.set(document.supplier_id, [...(documentsBySupplier.get(document.supplier_id) || []), document]);
      const optionsByGroup = new Map<string, any[]>();
      for (const option of requirementOptions || []) optionsByGroup.set(option.group_id, [...(optionsByGroup.get(option.group_id) || []), option]);
      const categoryNames = (supplier: any) => Array.isArray(supplier.business_category) ? supplier.business_category : String(supplier.business_category || 'OTHER').split(/[,;|]/).map((value) => value.trim()).filter(Boolean);
      const enriched = approved.map((supplier: any) => {
        const directors = peopleBySupplier.get(supplier.id) || [];
        const femaleDirectors = directors.filter((person) => String(person.gender || '').toUpperCase() === 'FEMALE').length;
        const youthDirectors = directors.filter((person) => person.date_of_birth && (Date.now() - new Date(person.date_of_birth).getTime()) / 31557600000 < 35).length;
        return { ...supplier, director_count: directors.length, female_directors: femaleDirectors, youth_directors: youthDirectors, women_owned: directors.length > 0 && femaleDirectors / directors.length > 0.5, youth_owned: directors.length > 0 && youthDirectors / directors.length > 0.5, categories: categoryNames(supplier), documents: documentsBySupplier.get(supplier.id) || [] };
      });
      const categories = new Map<string, number>();
      const sizes = new Map<string, number>();
      for (const supplier of enriched) { categories.set(supplier.business_category || 'OTHER', (categories.get(supplier.business_category || 'OTHER') || 0) + 1); sizes.set(supplier.business_size || 'UNCLASSIFIED', (sizes.get(supplier.business_size || 'UNCLASSIFIED') || 0) + 1); }
      const categoryEvidence = (requirementGroups || []).map((group: any) => {
        const categorySuppliers = enriched.filter((supplier: any) => supplier.categories.includes(group.category));
        const options = optionsByGroup.get(group.id) || [];
        const withEvidence = categorySuppliers.filter((supplier: any) => supplier.documents.some((document: any) => options.some((option: any) => option.document_type === document.document_type)));
        const verified = categorySuppliers.filter((supplier: any) => supplier.documents.some((document: any) => document.verification_status === 'VERIFIED' && options.some((option: any) => option.document_type === document.document_type)));
        return { group_code: group.group_code, category: group.category, label: group.label, description: group.description, requirement_level: group.requirement_level, is_mandatory: group.is_mandatory, total: categorySuppliers.length, withEvidence: withEvidence.length, verified: verified.length, missing: Math.max(0, categorySuppliers.length - withEvidence.length), coverage: categorySuppliers.length ? Math.round((verified.length / categorySuppliers.length) * 1000) / 10 : 0, suppliers: categorySuppliers.map((supplier: any) => ({ id: supplier.id, company_name: supplier.company_name, country: supplier.country, submitted: supplier.documents.some((document: any) => options.some((option: any) => option.document_type === document.document_type)), verified: supplier.documents.some((document: any) => document.verification_status === 'VERIFIED' && options.some((option: any) => option.document_type === document.document_type)) })) };
      }).filter((row: any) => row.total > 0);
      const certificationEvidence = (requirementGroups || []).flatMap((group: any) => (optionsByGroup.get(group.id) || []).map((option: any) => {
        const categorySuppliers = enriched.filter((supplier: any) => supplier.categories.includes(group.category));
        const submitted = categorySuppliers.filter((supplier: any) => supplier.documents.some((document: any) => document.document_type === option.document_type));
        const verified = submitted.filter((supplier: any) => supplier.documents.some((document: any) => document.document_type === option.document_type && document.verification_status === 'VERIFIED'));
        return { document_type: option.document_type, label: option.label, category: group.category, categoryLabel: group.label, requirement_level: group.requirement_level, is_mandatory: group.is_mandatory, total: categorySuppliers.length, submitted: submitted.length, verified: verified.length, missing: Math.max(0, categorySuppliers.length - submitted.length), coverage: categorySuppliers.length ? Math.round((verified.length / categorySuppliers.length) * 1000) / 10 : 0, suppliers: submitted.map((supplier: any) => ({ id: supplier.id, company_name: supplier.company_name, country: supplier.country })) };
      }));
      const evidenceSuppliers = enriched.filter((supplier: any) => supplier.documents.some((document: any) => document.document_type && (document.verification_status === 'VERIFIED' || document.verification_status === 'PENDING'))).length;
      payload = { suppliers: supplierRows, sustainability: { suppliers: enriched, total: enriched.length, local: enriched.filter((s: any) => s.country === 'Zimbabwe').length, womenOwned: enriched.filter((s: any) => s.women_owned).length, youthOwned: enriched.filter((s: any) => s.youth_owned).length, farmers: enriched.filter((s: any) => s.is_small_scale_farmer).length, directors: enriched.reduce((sum: number, s: any) => sum + s.director_count, 0), femaleDirectors: enriched.reduce((sum: number, s: any) => sum + s.female_directors, 0), youthDirectors: enriched.reduce((sum: number, s: any) => sum + s.youth_directors, 0), categories: [...categories.entries()].sort((a, b) => b[1] - a[1]), sizes: [...sizes.entries()], evidenceSuppliers, evidenceDocuments: (sustainabilityDocuments || []).length, verifiedEvidenceDocuments: (sustainabilityDocuments || []).filter((document: any) => document.verification_status === 'VERIFIED').length, categoryEvidence, certificationEvidence } };
    } else payload = { suppliers: supplierRows };
  } else if (section === 'expiry') {
    const { data } = await db.from('documents')
      .select('*,suppliers(id,company_name,email,status)')
      .eq('is_archived', false).not('expiry_date', 'is', null).order('expiry_date').limit(1000);
    payload = { documents: data || [] };
  } else if (section === 'audit') {
    const { data } = await db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(500);
    payload = { logs: data || [] };
  } else if (section === 'messages') {
    const { data } = await db.from('message_threads')
      .select('*,suppliers(id,company_name,email),messages(id,content,sender_type,created_at,is_read)')
      .order('updated_at', { ascending: false }).limit(200);
    payload = { threads: data || [] };
  } else if (section === 'profile-changes') {
    const { data } = await db.from('profile_change_requests')
      .select('*,suppliers(id,company_name,email)').order('created_at', { ascending: false }).limit(500);
    payload = { changes: data || [] };
  } else if (section === 'users/admin') {
    const { data } = await db.from('admin_users').select('id,auth_user_id,email,full_name,role,is_active,created_at,last_login').order('created_at', { ascending: false });
    payload = { admins: data || [] };
  } else if (section === 'price-tracking' || section.startsWith('price-tracking/')) {
    // Load only the data needed by the selected price-tracking page. The old
    // catch-all query fetched observations, upload lines, batches, and
    // suppliers even for the catalogue and manual-entry screens.
    const pricePayload = {
      benchmarkItems: [] as any[],
      benchmarkObservations: [] as any[],
      benchmarkSuppliers: [] as any[],
      benchmarkBatches: [] as any[],
      benchmarkUploadLines: [] as any[]
    };
    let loadError: string | null = null;
    const loadItems = async () => db.from('price_benchmark_items')
      .select('id,item_code,item_name,category,specification,standard_uom,is_active,created_at')
      .eq('is_active', true).order('item_name').limit(2000);
    const loadObservations = async () => db.from('price_benchmark_observations')
      .select('id,item_id,supplier_id,supplier_name,supplier_region,destination_property,quoted_amount,quoted_quantity,quoted_uom,conversion_factor,standard_uom_snapshot,normalized_price,currency,quote_date,valid_until,tax_included,delivery_included,source_type,source_file_name,source_document_path,source_batch_id,notes,quality_flags,created_at,price_benchmark_items(id,item_code,item_name,category,standard_uom,specification)')
      .eq('status', 'ACTIVE').order('quote_date', { ascending: false }).limit(25000);
    const loadBatches = async () => db.from('price_benchmark_upload_batches')
      .select('id,file_name,storage_path,content_type,file_size,status,uploaded_by,uploaded_at,published_at,rejection_reason')
      .order('uploaded_at', { ascending: false }).limit(500);
    const loadUploadLines = async () => db.from('price_benchmark_upload_lines')
      .select('id,batch_id,line_number,item_id,raw_item_name,supplier_id,supplier_name,supplier_region,destination_property,quoted_amount,quoted_quantity,quoted_uom,conversion_factor,normalized_price,currency,quote_date,valid_until,tax_included,delivery_included,validation_status,validation_messages,quality_flags,observation_id,price_benchmark_items(id,item_code,item_name,standard_uom)')
      .order('created_at', { ascending: false }).limit(5000);
    const needsSuppliers = section === 'price-tracking' || section === 'price-tracking/enter-price' || section === 'price-tracking/upload';
    const loadSuppliers = async () => {
      const { url: serviceUrl, serviceRoleKey } = getServiceSupabaseConfig();
      const priceService = createClient(serviceUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
      return priceService.from('suppliers').select('id,company_name,business_category,status,country,city').eq('status', 'APPROVED').order('company_name').limit(2000);
    };
    const needsObservations = section === 'price-tracking' || section === 'price-tracking/matrix' || section === 'price-tracking/history' || section === 'price-tracking/review';
    const needsBatches = section === 'price-tracking/upload' || section === 'price-tracking/review';
    const needsUploadLines = section === 'price-tracking/review';
    const needsItems = true;
    const [itemsResult, observationsResult, suppliersResult, batchesResult, uploadLinesResult] = await Promise.all([
      needsItems ? loadItems() : Promise.resolve({ data: [], error: null }),
      needsObservations ? loadObservations() : Promise.resolve({ data: [], error: null }),
      needsSuppliers ? loadSuppliers() : Promise.resolve({ data: [], error: null }),
      needsBatches ? loadBatches() : Promise.resolve({ data: [], error: null }),
      needsUploadLines ? loadUploadLines() : Promise.resolve({ data: [], error: null })
    ]);
    if (itemsResult.error || observationsResult.error || suppliersResult.error || batchesResult.error || uploadLinesResult.error) {
      loadError = itemsResult.error?.message || observationsResult.error?.message || suppliersResult.error?.message || batchesResult.error?.message || uploadLinesResult.error?.message || 'Unable to load price benchmark data';
    }
    if (loadError) throw error(500, loadError);
    pricePayload.benchmarkItems = itemsResult.data || [];
    pricePayload.benchmarkObservations = observationsResult.data || [];
    pricePayload.benchmarkSuppliers = suppliersResult.data || [];
    pricePayload.benchmarkBatches = batchesResult.data || [];
    pricePayload.benchmarkUploadLines = uploadLinesResult.data || [];
    payload = pricePayload;
  } else if (section === 'register-supplier') {
    payload = {};
  } else {
    throw error(404, 'Administration page not found');
  }
  return { section, admin, ...payload };
};

const value = (form: FormData, key: string) => String(form.get(key) || '').trim();
const medianNumber = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const hotelByName: Map<string, { name: string; location: string }> = new Map(hotelProperties.map(([name, location]) => [name, { name, location }]));

function parseCsvRows(input: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"' && input[index + 1] === '"' && quoted) { cell += '"'; index += 1; continue; }
    if (character === '"') { quoted = !quoted; continue; }
    if (character === ',' && !quoted) { row.push(cell.trim()); cell = ''; continue; }
    if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && input[index + 1] === '\n') index += 1;
      row.push(cell.trim()); cell = '';
      if (row.some(Boolean)) rows.push(row);
      row = [];
      continue;
    }
    cell += character;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const normalizedHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export const actions = {
  runComplianceCheck: async ({ locals }) => {
    const { admin } = await requireAdmin(locals);
    if (!['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) return fail(403, { message: 'You do not have permission to run compliance checks.' });
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const { data, error: jobError } = await service.rpc('run_document_compliance_job_baas');
    if (jobError) return fail(400, { message: jobError.message });
    await service.from('audit_logs').insert({
      user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email,
      action: 'SUPPLIER_COMPLIANCE_CHECK_RUN', action_description: 'Ran the supplier document compliance check.',
      resource_type: 'compliance_job', resource_name: 'Supplier document compliance check',
      target_type: 'compliance_job', metadata: { suspended_suppliers: data?.suspended_suppliers || 0 }
    });
    return { success: true, message: `Compliance check completed. ${data?.suspended_suppliers || 0} supplier(s) suspended.` };
  },
  reactivateSupplier: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (!['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) return fail(403, { message: 'You do not have permission to reactivate suppliers.' });
    const form = await request.formData();
    const supplierId = value(form, 'supplier_id');
    if (!supplierId) return fail(400, { message: 'Supplier reference is missing.' });
    const { error: rpcError } = await locals.supabase.rpc('unsuspend_supplier_baas', { p_supplier_id: supplierId });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: 'Supplier reactivated successfully.' };
  },

  createBenchmarkItem: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (!['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) return fail(403, { message: 'Only procurement managers and system administrators can create benchmark items.' });
    const form = await request.formData();
    const itemCode = value(form, 'item_code').toUpperCase().replace(/\s+/g, '-');
    const itemName = value(form, 'item_name');
    const category = value(form, 'category') || 'OTHER';
    const specification = value(form, 'specification') || null;
    const standardUom = value(form, 'standard_uom');
    if (!/^[A-Z0-9][A-Z0-9._-]{2,59}$/.test(itemCode)) return fail(400, { message: 'Use an item code with 3-60 letters, numbers, dots, underscores, or hyphens.' });
    if (itemName.length < 2) return fail(400, { message: 'Enter an item name.' });
    if (!standardUom) return fail(400, { message: 'Enter the standard unit of measure.' });
    const { error: rpcError } = await locals.supabase.rpc('create_price_benchmark_item_baas', {
      p_item_code: itemCode, p_item_name: itemName, p_category: category,
      p_specification: specification, p_standard_uom: standardUom
    });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: `${itemName} was added to the benchmark catalogue.` };
  },

  recordBenchmarkPrice: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    const form = await request.formData();
    const itemId = value(form, 'item_id');
    const supplierId = value(form, 'supplier_id') || null;
    const manuallyEnteredSupplierName = value(form, 'supplier_name');
    const hotelName = value(form, 'hotel_name') || value(form, 'destination_property');
    const hotel = hotelByName.get(hotelName);
    const quotedAmount = Number(value(form, 'standard_unit_price') || value(form, 'quoted_amount'));
    const currency = value(form, 'currency') || 'USD';
    const quoteDate = value(form, 'quote_date') || null;
    const validUntil = value(form, 'valid_until') || null;
    const taxIncluded = form.get('tax_included') === 'on';
    const deliveryIncluded = form.get('delivery_included') === 'on';
    const notes = value(form, 'notes') || null;
    if (!itemId || !hotel) return fail(400, { message: 'Select a catalogue item and one of the registered RTG hotels.' });
    const { data: item, error: itemError } = await locals.supabase.from('price_benchmark_items').select('id,category,standard_uom,is_active').eq('id', itemId).maybeSingle();
    if (itemError || !item?.is_active) return fail(400, { message: 'Select an active catalogue item.' });
    let supplierName = manuallyEnteredSupplierName;
    if (supplierId) {
      const { data: supplier, error: supplierError } = await locals.supabase.from('suppliers').select('id,company_name,business_category,status').eq('id', supplierId).maybeSingle();
      if (supplierError || !supplier || supplier.status !== 'APPROVED') return fail(400, { message: 'Select an approved registered supplier or enter a supplier name.' });
      if (supplier.business_category !== item.category) return fail(400, { message: 'The selected supplier is not registered in this product category.' });
      supplierName = supplier.company_name;
    }
    if (!supplierName) return fail(400, { message: 'Select a registered supplier or enter a supplier name.' });
    const supplierRegion = hotel.location;
    const destinationProperty = hotel.name;
    const quotedQuantity = 1;
    const quotedUom = item.standard_uom;
    const conversionFactor = 1;
    if (!Number.isFinite(quotedAmount) || quotedAmount <= 0) return fail(400, { message: 'Standard unit price must be greater than zero.' });
    if (!['USD', 'ZIG', 'ZAR'].includes(currency)) return fail(400, { message: 'Select a supported currency.' });
    const { error: rpcError } = await locals.supabase.rpc('record_price_benchmark_observation_baas', {
      p_item_id: itemId, p_supplier_id: supplierId, p_supplier_name: supplierName,
      p_supplier_region: supplierRegion, p_destination_property: destinationProperty,
      p_quoted_amount: quotedAmount, p_quoted_quantity: quotedQuantity, p_quoted_uom: quotedUom,
      p_conversion_factor: conversionFactor, p_currency: currency, p_quote_date: quoteDate,
      p_valid_until: validUntil, p_tax_included: taxIncluded, p_delivery_included: deliveryIncluded,
      p_notes: notes
    });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: `Price recorded by ${admin.full_name}. The observation is now available for benchmarking.` };
  },

  updateBenchmarkItem: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (!['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) return fail(403, { message: 'Only procurement managers and system administrators can manage catalogue items.' });
    const form = await request.formData();
    const itemId = value(form, 'item_id');
    const itemName = value(form, 'item_name');
    const category = value(form, 'category') || 'OTHER';
    const specification = value(form, 'specification') || null;
    const standardUom = value(form, 'standard_uom');
    const { error: rpcError } = await locals.supabase.rpc('update_price_benchmark_item_baas', {
      p_item_id: itemId, p_item_name: itemName, p_category: category,
      p_specification: specification, p_standard_uom: standardUom
    });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: `${itemName} was updated.` };
  },

  retireBenchmarkItem: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (!['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) return fail(403, { message: 'Only procurement managers and system administrators can retire catalogue items.' });
    const form = await request.formData();
    const itemId = value(form, 'item_id');
    const { error: rpcError } = await locals.supabase.rpc('retire_price_benchmark_item_baas', { p_item_id: itemId });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: 'Catalogue item retired. Historical observations remain available.' };
  },

  uploadBenchmarkQuotation: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    const form = await request.formData();
    const file = form.get('quote_file');
    if (!(file instanceof File) || file.size <= 0) return fail(400, { message: 'Upload a quotation document.' });
    if (file.size > 20 * 1024 * 1024) return fail(400, { message: 'Quotation documents must be 20 MB or smaller.' });
    const allowedTypes = new Set(['application/pdf', 'text/csv', 'application/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'image/jpeg', 'image/png']);
    if (file.type && !allowedTypes.has(file.type)) return fail(400, { message: 'Use PDF, CSV, Excel, JPG, or PNG quotation documents.' });
    let itemIds = form.getAll('line_item_id').map((entry) => String(entry).trim());
    let rawItemNames = form.getAll('line_item_name').map((entry) => String(entry).trim());
    let supplierIds = form.getAll('line_supplier_id').map((entry) => String(entry).trim());
    let supplierNames = form.getAll('line_supplier_name').map((entry) => String(entry).trim());
    let supplierRegions = form.getAll('line_supplier_region').map((entry) => String(entry).trim());
    let destinationProperties = form.getAll('line_hotel_name').map((entry) => String(entry).trim());
    if (!destinationProperties.length) destinationProperties = form.getAll('line_destination_property').map((entry) => String(entry).trim());
    let quotedAmounts = form.getAll('line_quoted_amount').map((entry) => String(entry).trim());
    let quotedQuantities = form.getAll('line_quoted_quantity').map((entry) => String(entry).trim());
    let quotedUoms = form.getAll('line_quoted_uom').map((entry) => String(entry).trim());
    let conversionFactors = form.getAll('line_conversion_factor').map((entry) => String(entry).trim());
    let currencies = form.getAll('line_currency').map((entry) => String(entry).trim());
    let quoteDates = form.getAll('line_quote_date').map((entry) => String(entry).trim());
    let validUntilDates = form.getAll('line_valid_until').map((entry) => String(entry).trim());
    let taxFlags = form.getAll('line_tax_included').map((entry) => String(entry));
    let deliveryFlags = form.getAll('line_delivery_included').map((entry) => String(entry));
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const selectedItemIds = itemIds.filter(Boolean);
    let catalogueQuery = service.from('price_benchmark_items').select('id,item_code,item_name,standard_uom').eq('is_active', true).order('item_name').limit(2000);
    if (selectedItemIds.length) catalogueQuery = catalogueQuery.in('id', selectedItemIds);
    const { data: catalogueItems, error: catalogueError } = await catalogueQuery;
    if (catalogueError) return fail(500, { message: catalogueError.message });
    const itemMap = new Map((catalogueItems || []).map((item: any) => [item.id, item]));

    // CSV quotations can be staged without hand-entering every line. The
    // header names are intentionally forgiving so supplier templates can use
    // item/product, price/unit price, and similar labels.
    if (!itemIds.length || !quotedAmounts.length) {
      const autoHotel = hotelByName.get(value(form, 'quote_hotel_name'));
      const autoSupplierId = value(form, 'quote_supplier_id') || '';
      const autoSupplierName = value(form, 'quote_supplier_name');
      const isCsv = /\.(csv|tsv)$/i.test(file.name) || ['text/csv', 'application/csv'].includes(file.type);
      if (!isCsv) return fail(400, { message: 'Automatic quotation extraction currently supports CSV/TSV files. For PDF or image quotes, add the reviewed line items manually.' });
      if (!autoHotel) return fail(400, { message: 'Select the RTG hotel represented by this quotation.' });
      const csvRows = parseCsvRows(await file.text());
      if (csvRows.length < 2) return fail(400, { message: 'The CSV quotation must contain a header row and at least one item row.' });
      const headers = csvRows[0].map(normalizedHeader);
      const indexOf = (...names: string[]) => names.map((name) => headers.indexOf(name)).find((index) => index >= 0) ?? -1;
      const itemIndex = indexOf('item_code', 'product_code', 'item', 'product', 'item_name', 'product_name');
      const priceIndex = indexOf('standard_unit_price', 'unit_price', 'price', 'amount', 'quoted_amount');
      if (itemIndex < 0 || priceIndex < 0) return fail(400, { message: 'CSV needs item/product and unit price columns. Example: item_code,unit_price.' });
      const supplierIndex = indexOf('supplier', 'supplier_name', 'vendor', 'vendor_name');
      const quantityIndex = indexOf('quantity', 'quoted_quantity');
      const uomIndex = indexOf('unit', 'uom', 'quoted_uom');
      const currencyIndex = indexOf('currency');
      const dateIndex = indexOf('quote_date', 'date', 'observation_date');
      const autoSupplier = autoSupplierId ? await service.from('suppliers').select('id,company_name').eq('id', autoSupplierId).maybeSingle() : { data: null, error: null };
      if (autoSupplier.error || (autoSupplierId && !autoSupplier.data)) return fail(400, { message: 'The selected registered supplier could not be found.' });
      const fallbackSupplierName = autoSupplier.data?.company_name || autoSupplierName;
      itemIds = []; rawItemNames = []; supplierIds = []; supplierNames = []; supplierRegions = []; destinationProperties = [];
      quotedAmounts = []; quotedQuantities = []; quotedUoms = []; conversionFactors = []; currencies = []; quoteDates = []; validUntilDates = []; taxFlags = []; deliveryFlags = [];
      for (const row of csvRows.slice(1)) {
        const rawItem = row[itemIndex] || '';
        const match = (catalogueItems || []).find((item: any) => item.item_code.toLowerCase() === rawItem.toLowerCase() || item.item_name.toLowerCase() === rawItem.toLowerCase());
        itemIds.push(match?.id || ''); rawItemNames.push(rawItem); supplierIds.push(autoSupplier.data?.id || ''); supplierNames.push(row[supplierIndex] || fallbackSupplierName || ''); supplierRegions.push(autoHotel.location); destinationProperties.push(autoHotel.name); quotedAmounts.push(row[priceIndex] || ''); quotedQuantities.push(quantityIndex >= 0 ? row[quantityIndex] || '1' : '1'); quotedUoms.push(uomIndex >= 0 ? row[uomIndex] || match?.standard_uom || '' : match?.standard_uom || ''); conversionFactors.push('1'); currencies.push(currencyIndex >= 0 ? row[currencyIndex] || value(form, 'quote_currency') || 'USD' : value(form, 'quote_currency') || 'USD'); quoteDates.push(dateIndex >= 0 ? row[dateIndex] || value(form, 'quote_date') : value(form, 'quote_date')); validUntilDates.push(''); taxFlags.push('false'); deliveryFlags.push('false');
      }
      const { data: autoItems } = await service.from('price_benchmark_items').select('id,item_code,item_name,standard_uom').in('id', itemIds.filter(Boolean)).eq('is_active', true);
      for (const item of autoItems || []) itemMap.set(item.id, item);
    }
    const rowCount = Math.max(itemIds.length, supplierNames.length, quotedAmounts.length);
    if (!rowCount || rowCount > 100) return fail(400, { message: 'Add between 1 and 100 quotation line items.' });
    const { data: existingObservations } = await service.from('price_benchmark_observations').select('item_id,supplier_name,quote_date,normalized_price,currency').eq('status', 'ACTIVE').limit(5000);
    const fileName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-180) || 'quotation';
    const batchId = crypto.randomUUID();
    const storagePath = `${admin.id}/${batchId}-${fileName}`;
    const { error: uploadError } = await service.storage.from('price-quotations').upload(storagePath, new Uint8Array(await file.arrayBuffer()), { contentType: file.type || 'application/octet-stream', upsert: false });
    if (uploadError) return fail(500, { message: `Quotation document could not be stored: ${uploadError.message}` });
    const { error: batchError } = await service.from('price_benchmark_upload_batches').insert({ id: batchId, file_name: file.name, storage_path: storagePath, content_type: file.type || 'application/octet-stream', file_size: file.size, status: 'REVIEW', uploaded_by: admin.id });
    if (batchError) { await service.storage.from('price-quotations').remove([storagePath]); return fail(500, { message: batchError.message }); }

    const lineRows = Array.from({ length: rowCount }, (_, index) => {
      const item = itemMap.get(itemIds[index]);
      const supplierName = supplierNames[index] || '';
      const hotel = hotelByName.get(destinationProperties[index]);
      const supplierRegion = hotel?.location || supplierRegions[index] || '';
      const currency = currencies[index] || '';
      const amount = Number(quotedAmounts[index]);
      const quantity = Number(quotedQuantities[index]);
      const factor = Number(conversionFactors[index] || '1');
      const messages: string[] = [];
      if (!item) messages.push('Select an active catalogue item.');
      if (!hotel) messages.push('Select one of the registered RTG hotels.');
      if (supplierName.length < 2) messages.push('Supplier name is required.');
      if (supplierRegion.length < 2) messages.push('Supplier region is required.');
      if (!Number.isFinite(amount) || amount <= 0) messages.push('Quoted amount must be greater than zero.');
      if (!Number.isFinite(quantity) || quantity <= 0) messages.push('Quoted quantity must be greater than zero.');
      if (!quotedUoms[index]) messages.push('Quoted unit is required.');
      if (!Number.isFinite(factor) || factor <= 0) messages.push('Conversion factor must be greater than zero.');
      if (!['USD', 'ZIG', 'ZAR'].includes(currency)) messages.push('Currency is not supported.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(quoteDates[index] || '')) messages.push('Quote date is required.');
      if (validUntilDates[index] && quoteDates[index] && validUntilDates[index] < quoteDates[index]) messages.push('Validity date cannot be before quote date.');
      const duplicate = (existingObservations || []).some((observation: any) => observation.item_id === itemIds[index] && observation.supplier_name?.toLowerCase() === supplierName.toLowerCase() && observation.quote_date === quoteDates[index]);
      if (duplicate) messages.push('A matching item, supplier, and quote date already exists.');
      const normalized = Number.isFinite(amount) && Number.isFinite(quantity) && Number.isFinite(factor) && quantity > 0 && factor > 0 ? amount / (quantity * factor) : null;
      const comparable = (existingObservations || []).filter((observation: any) => observation.item_id === itemIds[index] && observation.currency === currency).map((observation: any) => Number(observation.normalized_price)).filter((price: number) => Number.isFinite(price));
      const baseline = comparable.length ? medianNumber(comparable) : null;
      const qualityFlags = baseline && normalized ? { outlier: normalized > baseline * 2 || normalized < baseline / 2, reference_price: baseline } : {};
      return { batch_id: batchId, line_number: index + 1, item_id: item?.id || null, raw_item_name: rawItemNames[index] || null, supplier_id: supplierIds[index] || null, supplier_name: supplierName || null, supplier_region: supplierRegion || null, destination_property: destinationProperties[index] || null, quoted_amount: Number.isFinite(amount) ? amount : null, quoted_quantity: Number.isFinite(quantity) ? quantity : null, quoted_uom: quotedUoms[index] || null, conversion_factor: Number.isFinite(factor) ? factor : null, currency: currency || null, quote_date: quoteDates[index] || null, valid_until: validUntilDates[index] || null, tax_included: taxFlags[index] === 'true' || taxFlags[index] === 'on', delivery_included: deliveryFlags[index] === 'true' || deliveryFlags[index] === 'on', validation_status: messages.some((message) => message.includes('already exists')) ? 'DUPLICATE' : messages.length ? 'INVALID' : 'VALID', validation_messages: messages, quality_flags: qualityFlags };
    });
    const { error: lineError } = await service.from('price_benchmark_upload_lines').insert(lineRows);
    if (lineError) { await service.from('price_benchmark_upload_batches').delete().eq('id', batchId); await service.storage.from('price-quotations').remove([storagePath]); return fail(500, { message: lineError.message }); }
    await service.from('audit_logs').insert({
      user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email,
      action: 'PRICE_BENCHMARK_QUOTATION_UPLOADED',
      action_description: `Uploaded quotation ${file.name} for review.`,
      resource_type: 'price_benchmark_upload_batch', resource_id: batchId, resource_name: file.name,
      target_type: 'price_benchmark_upload_batch', target_id: batchId,
      metadata: {
        line_count: lineRows.length,
        valid_line_count: lineRows.filter((row: any) => row.validation_status === 'VALID').length,
        invalid_line_count: lineRows.filter((row: any) => row.validation_status !== 'VALID').length
      }
    });
    return { success: true, message: `Quotation uploaded for review. ${lineRows.filter((row) => row.validation_status === 'VALID').length} line(s) are ready and ${lineRows.filter((row) => row.validation_status !== 'VALID').length} require attention.` };
  },

  publishBenchmarkBatch: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (!['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) return fail(403, { message: 'Only procurement managers and system administrators can publish quotation batches.' });
    const form = await request.formData();
    const batchId = value(form, 'batch_id');
    const { data, error: rpcError } = await locals.supabase.rpc('publish_price_benchmark_batch_baas', { p_batch_id: batchId });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: `Quotation batch published. ${data || 0} price observation(s) were added to the benchmark.` };
  },
  createAdmin: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (admin.role !== 'SYSTEM_ADMIN') return fail(403, { message: 'Only a System Administrator can create internal users.' });
    const form = await request.formData();
    const email = value(form, 'email').toLowerCase();
    const fullName = value(form, 'full_name');
    const role = value(form, 'role') || 'PROCUREMENT_OFFICER';
    const password = value(form, 'password');
    if (!isEmail(email) || !fullName || fullName.length > 150) return fail(400, { message: 'Enter a valid name and email address.' });
    if (!ADMIN_ROLES.includes(role as (typeof ADMIN_ROLES)[number])) return fail(400, { message: 'Choose a valid procurement role.' });
    const passwordError = passwordPolicyError(password);
    if (passwordError) return fail(400, { message: passwordError });
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const { data, error: authError } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { role } });
    if (authError || !data.user) return fail(400, { message: authError?.message || 'Could not create the user.' });
    const { error: profileError } = await service.from('admin_users').insert({
      auth_user_id: data.user.id, email, full_name: fullName, role, is_active: true, password_hash: 'SUPABASE_AUTH'
    });
    if (profileError) {
      await service.auth.admin.deleteUser(data.user.id);
      return fail(400, { message: profileError.message });
    }
    await service.from('audit_logs').insert({
      user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email,
      action: 'ADMIN_USER_CREATED', action_description: `Created internal user ${fullName} with role ${role}.`,
      resource_type: 'admin_user', resource_id: data.user.id, resource_name: fullName,
      target_type: 'admin_user', target_id: data.user.id,
      metadata: { email, role }
    });
    return { success: true, message: 'Internal user created.' };
  },
  updateVendorAccount: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (!['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER'].includes(admin.role)) return fail(403, { message: 'You do not have permission to manage vendor accounts.' });
    const form = await request.formData();
    const authUserId = value(form, 'auth_user_id');
    const email = value(form, 'email').toLowerCase();
    const companyName = value(form, 'company_name');
    const password = value(form, 'password');
    if (!authUserId || (!email && !password && !companyName)) return fail(400, { message: 'Provide an account detail to update.' });
    if (email && !isEmail(email)) return fail(400, { message: 'Enter a valid email address.' });
    const passwordError = password ? passwordPolicyError(password) : null;
    if (passwordError) return fail(400, { message: passwordError });
    const { url: supabaseUrl, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data: vendor, error: vendorError } = await service.from('suppliers').select('id,company_name,email,auth_user_id').eq('auth_user_id', authUserId).maybeSingle();
    if (vendorError || !vendor) return fail(404, { message: 'The selected account is not a vendor account.' });
    const updates: { email?: string; password?: string } = {};
    if (email) updates.email = email;
    if (password) updates.password = password;
    if (email || companyName) {
      const { error: supplierError } = await service.from('suppliers').update({ ...(email ? { email } : {}), ...(companyName ? { company_name: companyName } : {}) }).eq('auth_user_id', authUserId);
      if (supplierError) return fail(400, { message: supplierError.message });
    }
    const { error: authError } = await service.auth.admin.updateUserById(authUserId, updates);
    if (authError) {
      if (email) await service.from('suppliers').update({ email: vendor.email }).eq('id', vendor.id);
      return fail(400, { message: authError.message });
    }
    await service.from('audit_logs').insert({
      user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email,
      action: 'VENDOR_ACCOUNT_UPDATED', action_description: `Updated account credentials for ${vendor.company_name}.`,
      resource_type: 'supplier', resource_id: vendor.id, resource_name: vendor.company_name,
      target_type: 'supplier', target_id: vendor.id,
      metadata: { email_changed: Boolean(email), password_reset: Boolean(password), company_name_changed: Boolean(companyName) }
    });
    return { success: true, message: 'Vendor account updated.' };
  },
  updateAdminAccount: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (admin.role !== 'SYSTEM_ADMIN') return fail(403, { message: 'Only a System Administrator can manage internal accounts.' });
    const form = await request.formData();
    const authUserId = value(form, 'auth_user_id');
    const email = value(form, 'email').toLowerCase();
    const fullName = value(form, 'full_name');
    const role = value(form, 'role');
    const active = value(form, 'is_active') !== 'false';
    if (!authUserId || !isEmail(email) || !fullName || !ADMIN_ROLES.includes(role as (typeof ADMIN_ROLES)[number])) return fail(400, { message: 'Enter a valid name, email, and role.' });
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const { error: authError } = await service.auth.admin.updateUserById(authUserId, { email, user_metadata: { role } });
    if (authError) return fail(400, { message: authError.message });
    const { error: profileError } = await service.from('admin_users').update({ email, full_name: fullName, role, is_active: active }).eq('auth_user_id', authUserId);
    if (profileError) return fail(400, { message: profileError.message });
    await service.from('audit_logs').insert({ user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email, action: 'ADMIN_USER_UPDATED', action_description: `Updated internal user ${fullName}.`, resource_type: 'admin_user', resource_id: authUserId, resource_name: fullName, target_type: 'admin_user', target_id: authUserId, metadata: { email, role, is_active: active } });
    return { success: true, message: 'Internal account updated.' };
  },
  sendPasswordReset: async ({ request, locals, url }) => {
    const { admin } = await requireAdmin(locals);
    const form = await request.formData();
    const email = value(form, 'email').toLowerCase();
    if (!isEmail(email)) return fail(400, { message: 'A valid account email is required.' });
    const { url: supabaseUrl, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { error: resetError } = await service.auth.resetPasswordForEmail(email, { redirectTo: `${getTrustedAppOrigin(url.origin)}/reset-password` });
    if (resetError) return fail(400, { message: resetError.message });
    await service.from('audit_logs').insert({ user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email, action: 'PASSWORD_RESET_REQUESTED', action_description: `Triggered a password reset email for ${email}.`, resource_type: 'auth_user', resource_name: email, target_type: 'auth_user', metadata: { email } });
    return { success: true, message: 'A password reset link has been sent to the account email.' };
  },
  deleteAccount: async ({ request, locals }) => {
    const { admin } = await requireAdmin(locals);
    if (admin.role !== 'SYSTEM_ADMIN') return fail(403, { message: 'Only a System Administrator can delete accounts.' });
    const form = await request.formData();
    const authUserId = value(form, 'auth_user_id');
    const supplierId = value(form, 'supplier_id');
    const email = value(form, 'email').toLowerCase();
    const accountType = value(form, 'account_type');
    if (!['vendor', 'admin'].includes(accountType) || (accountType === 'admin' && !authUserId)) return fail(400, { message: 'Invalid account selected.' });
    if (accountType === 'admin' && authUserId === admin.auth_user_id) return fail(400, { message: 'You cannot delete your own active account.' });
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
    let resolvedAuthUserId = authUserId;
    let deletedResourceId = authUserId;
    let deletedResourceName = authUserId;
    if (accountType === 'vendor') {
      // Older supplier records can exist without a populated auth_user_id.
      // Resolve the row by its stable supplier id so those profiles can still
      // be removed, while auth-only vendor accounts continue to work by id.
      let vendorQuery = service.from('suppliers').select('id,company_name,email,auth_user_id');
      if (supplierId) vendorQuery = vendorQuery.eq('id', supplierId);
      else if (authUserId) vendorQuery = vendorQuery.eq('auth_user_id', authUserId);
      else if (email) vendorQuery = vendorQuery.eq('email', email);
      else return fail(400, { message: 'The vendor profile reference is missing.' });
      const { data: vendor, error: vendorLookupError } = await vendorQuery.maybeSingle();
      if (vendorLookupError) return fail(400, { message: vendorLookupError.message });
      if (vendor) {
        // Prefer the server-resolved relationship; never delete an auth user
        // supplied by the browser when the supplier row has no such link.
        resolvedAuthUserId = vendor.auth_user_id || '';
        deletedResourceId = vendor.id;
        deletedResourceName = vendor.company_name || vendor.email || vendor.id;
        const { error: supplierError } = await service.from('suppliers').delete().eq('id', vendor.id);
        if (supplierError) return fail(400, { message: supplierError.message });
      } else if (!resolvedAuthUserId) {
        return fail(404, { message: 'The selected vendor profile could not be found.' });
      }
    } else {
      const { error: profileError } = await service.from('admin_users').delete().eq('auth_user_id', authUserId);
      if (profileError) return fail(400, { message: profileError.message });
    }
    if (resolvedAuthUserId) {
      const { error: authError } = await service.auth.admin.deleteUser(resolvedAuthUserId);
      if (authError) return fail(400, { message: authError.message });
    }
    await service.from('audit_logs').insert({ user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email, action: 'ACCOUNT_DELETED', action_description: `Deleted ${accountType} account ${deletedResourceName}.`, resource_type: accountType === 'vendor' ? 'supplier' : 'auth_user', resource_id: deletedResourceId, resource_name: deletedResourceName, target_type: accountType, target_id: deletedResourceId, metadata: { account_type: accountType, auth_user_id: resolvedAuthUserId || null } });
    return { success: true, message: 'Account deleted.' };
  },
  registerSupplier: async ({ request, locals, url }) => {
    const { admin } = await requireAdmin(locals);
    const form = await request.formData();
    const category = value(form, 'business_category');
    const email = value(form, 'email').toLowerCase();
    const required = ['company_name','contact_person_name','phone','street_address','city','state_province','country'];
    if (!isEmail(email) || !businessCategories.some(([key]) => key === category) || required.some((field) => !value(form, field))) {
      return fail(400, { message: 'Complete all required company, contact, and address fields.' });
    }
    if (!value(form, 'registration_number') || !value(form, 'tax_id')) {
      return fail(400, { message: 'Registration number and tax ID are required for this admin-led formal supplier flow.' });
    }
    const { url: supabaseUrl, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data: auth, error: authError } = await service.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${getTrustedAppOrigin(url.origin)}/auth/callback?next=/reset-password`,
      data: { role: 'VENDOR' }
    });
    if (authError || !auth.user) return fail(400, { message: authError?.message || 'Could not invite vendor access.' });
    const { data: supplier, error: insertError } = await service.from('suppliers').insert({
      auth_user_id: auth.user.id,
      company_name: value(form, 'company_name'),
      business_category: category,
      registration_number: value(form, 'registration_number') || null,
      tax_id: value(form, 'tax_id') || null,
      years_in_business: Number(value(form, 'years_in_business') || 0),
      contact_person_name: value(form, 'contact_person_name'),
      contact_person_title: value(form, 'contact_person_title') || 'Contact',
      email,
      phone: value(form, 'phone'),
      street_address: value(form, 'street_address'),
      city: value(form, 'city'),
      state_province: value(form, 'state_province'),
      postal_code: value(form, 'postal_code') || null,
      country: value(form, 'country') || 'Zimbabwe',
      // Keep the application editable until people, references, and all configured
      // documents are complete. Only the hardened submission RPC may advance it.
      status: 'INCOMPLETE',
      submitted_at: null,
      registered_by_admin: true,
      registered_by_admin_email: admin.email
    }).select('id').single();
    if (insertError || !supplier) {
      await service.auth.admin.deleteUser(auth.user.id);
      return fail(400, { message: insertError?.message || 'Could not create supplier.' });
    }
    const { error: categoryError } = await service.from('supplier_categories').insert({ supplier_id: supplier.id, category });
    if (categoryError) {
      await service.from('suppliers').delete().eq('id', supplier.id);
      await service.auth.admin.deleteUser(auth.user.id);
      return fail(400, { message: categoryError.message });
    }
    await service.from('audit_logs').insert({
      user_type: 'admin', admin_id: admin.id, admin_email: admin.email, user_email: admin.email,
      action: 'ADMIN_REGISTERED_SUPPLIER', action_description: `Created supplier application for ${value(form, 'company_name')}.`,
      resource_type: 'supplier', resource_id: supplier.id, resource_name: value(form, 'company_name'),
      target_type: 'supplier', target_id: supplier.id,
      metadata: { email, category }
    });
    return { success: true, message: 'Supplier created as an editable application. Supabase has sent the vendor invitation email.' };
  }
};
