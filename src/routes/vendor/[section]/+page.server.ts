import { error, fail, redirect } from '@sveltejs/kit';
import { isHttpUrl, normalizeWebsite } from '$lib/server/validation';

async function requireSupplier(locals: App.Locals) {
  const { user } = await locals.safeGetSession();
  if (!user) throw redirect(303, '/vendor/login');
  const { data: supplier } = await locals.supabase.from('suppliers').select('*').eq('auth_user_id', user.id).maybeSingle();
  if (!supplier) throw redirect(303, '/vendor/login');
  return { user, supplier };
}

export const load = async ({ locals, params }) => {
  const { supplier } = await requireSupplier(locals);
  const db = locals.supabase;
  const section = params.section || 'dashboard';
  let payload: Record<string, unknown> = {};
  if (['dashboard','documents','expiry'].includes(section)) {
    const [{ data: documents }, { data: timeline }, { data: categories }, { data: requirements, error: requirementsError }] = await Promise.all([
      db.from('documents').select('*').eq('supplier_id', supplier.id).eq('is_archived', false).order('uploaded_at', { ascending: false }),
      db.from('supplier_status_history').select('*').eq('supplier_id', supplier.id).order('created_at', { ascending: false }),
      db.from('supplier_categories').select('*').eq('supplier_id', supplier.id),
      db.rpc('get_supplier_document_requirements_baas', { p_supplier_id: supplier.id })
    ]);
    if (requirementsError) throw error(500, requirementsError.message);
    payload = { documents: documents || [], timeline: timeline || [], categories: categories || [], requirements: requirements || [] };
  } else if (section === 'profile') {
    const [{ data: people }, { data: references }, { data: requests }, { data: categories }] = await Promise.all([
      db.from('supplier_key_persons').select('*').eq('supplier_id', supplier.id),
      db.from('supplier_trade_references').select('*').eq('supplier_id', supplier.id),
      db.from('profile_change_requests').select('*').eq('supplier_id', supplier.id).order('created_at', { ascending: false }),
      db.from('supplier_categories').select('*').eq('supplier_id', supplier.id)
    ]);
    payload = { people: people || [], references: references || [], requests: requests || [], categories: categories || [] };
  } else if (section === 'messages') {
    const { data } = await db.from('message_threads').select('*,messages(*)').eq('supplier_id', supplier.id).order('updated_at', { ascending: false });
    payload = { threads: data || [] };
  } else if (section !== 'help') {
    throw error(404, 'Supplier page not found');
  }
  return { section, supplier, ...payload };
};

export const actions = {
  submitApplication: async ({ locals }) => {
    const { supplier } = await requireSupplier(locals);
    const { error: rpcError } = await locals.supabase.rpc('submit_supplier_application_baas', { p_supplier_id: supplier.id });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: 'Your application has been submitted to procurement.' };
  },
  updateProfile: async ({ request, locals }) => {
    const { supplier } = await requireSupplier(locals);
    const form = await request.formData();
    const allowed = ['company_name','registration_number','tax_id','years_in_business','website','employee_count','contact_person_name','contact_person_title','phone','street_address','city','state_province','postal_code','country'];
    const changes: Record<string, string | number | null> = Object.fromEntries(
      allowed.map((key) => [key, String(form.get(key) || '').trim() || null])
    );
    const yearsInBusiness = Number(changes.years_in_business || 0);
    changes.years_in_business = yearsInBusiness;
    changes.employee_count = changes.employee_count ? Number(changes.employee_count) : null;
    const requiredProfileFields = ['company_name','contact_person_name','contact_person_title','phone','street_address','city','state_province','country'];
    if (requiredProfileFields.some((key) => !changes[key])) {
      return fail(400, { message: 'Complete all required company, contact, and address fields.' });
    }
    if (!Number.isFinite(yearsInBusiness) || yearsInBusiness < 0) {
      return fail(400, { message: 'Years in business must be zero or greater.' });
    }
    if (!isHttpUrl(String(changes.website || ''))) return fail(400, { message: 'Website must be a valid website address.' });
    changes.website = normalizeWebsite(String(changes.website || ''));
    const { data: result, error: updateError } = await locals.supabase.rpc('update_supplier_profile_baas', { p_changes: changes });
    if (updateError) return fail(400, { message: updateError.message });
    return {
      success: true,
      message: result?.approval_request_created
        ? 'Permitted contact details were updated and controlled changes were sent to procurement.'
        : 'Profile updated.'
    };
  }
};
