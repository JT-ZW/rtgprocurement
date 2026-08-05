import { error, fail, redirect } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { getServiceSupabaseConfig } from '$lib/server/supabase-config';
import { createClient as createServiceClient } from '@supabase/supabase-js';

async function writeAdminAudit(
  service: any,
  admin: { id: string; email: string; full_name?: string | null },
  action: string,
  resourceType: string,
  resourceId: string,
  resourceName: string,
  description: string,
  metadata: Record<string, unknown> = {}
) {
  const { error: auditError } = await service.from('audit_logs').insert({
    user_type: 'admin',
    admin_id: admin.id,
    admin_email: admin.email,
    user_email: admin.email,
    user_name: admin.full_name || admin.email,
    action,
    action_description: description,
    resource_type: resourceType,
    resource_id: resourceId,
    resource_name: resourceName,
    target_type: resourceType,
    target_id: resourceId,
    metadata
  });
  return auditError;
}

async function requireAdmin(locals: App.Locals, allowedRoles?: string[]) {
  const { user } = await locals.safeGetSession();
  if (!user) throw redirect(303, '/admin/login');
  const { data: admin } = await locals.supabase.from('admin_users')
    .select('id,email,full_name,role,is_active').eq('auth_user_id', user.id).maybeSingle();
  if (!admin?.is_active) throw redirect(303, '/admin/login');
  if (allowedRoles && !allowedRoles.includes(admin.role)) throw error(403, 'You do not have permission to perform this operation.');
  return admin;
}

export const load = async ({ locals, params }) => {
  const admin = await requireAdmin(locals);
  const db = locals.supabase;
  const [
    { data: supplier, error: supplierError },
    { data: documents },
    { data: categories },
    { data: people },
    { data: references },
    { data: timeline },
    { data: changes },
    { data: requirements }
  ] = await Promise.all([
    db.from('suppliers').select('*').eq('id', params.id).single(),
    db.from('documents').select('*').eq('supplier_id', params.id).eq('is_archived', false).order('uploaded_at', { ascending: false }),
    db.from('supplier_categories').select('*').eq('supplier_id', params.id),
    db.from('supplier_key_persons').select('*').eq('supplier_id', params.id),
    db.from('supplier_trade_references').select('*').eq('supplier_id', params.id),
    db.from('supplier_status_history').select('*').eq('supplier_id', params.id).order('created_at', { ascending: false }),
    db.from('profile_change_requests').select('*').eq('supplier_id', params.id).order('created_at', { ascending: false }),
    db.rpc('get_supplier_document_requirements_baas', { p_supplier_id: params.id })
  ]);
  if (supplierError || !supplier) throw error(404, 'Supplier not found');
  return { admin, supplier, documents: documents || [], categories: categories || [], people: people || [], references: references || [], timeline: timeline || [], changes: changes || [], requirements: requirements || [] };
};

export const actions = {
  review: async ({ request, locals, params }) => {
    const admin = await requireAdmin(locals, ['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER']);
    const form = await request.formData();
    const decision = String(form.get('decision') || '');
    const notes = String(form.get('notes') || '').trim().slice(0, 2000) || null;
    const reason = String(form.get('reason') || '').trim().slice(0, 2000) || null;
    if (!['APPROVED','REJECTED','NEED_MORE_INFO'].includes(decision)) return fail(400, { message: 'Choose a valid review decision.' });
    if (['REJECTED','NEED_MORE_INFO'].includes(decision) && (!reason || reason.length < 10)) return fail(400, { message: decision === 'REJECTED' ? 'Enter a clear rejection reason of at least 10 characters.' : 'Explain the required information in at least 10 characters.' });
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createServiceClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const [{ data: supplier, error: supplierError }, { data: documents, error: documentsError }] = await Promise.all([
      service.from('suppliers').select('id,status,company_name,email').eq('id', params.id).single(),
      service.from('documents').select('id,document_type,verification_status,is_archived').eq('supplier_id', params.id).eq('is_archived', false)
    ]);
    if (supplierError || !supplier) return fail(404, { message: 'Supplier not found.' });
    if (documentsError) return fail(400, { message: documentsError.message });
    if (!['SUBMITTED','UNDER_REVIEW','NEED_MORE_INFO'].includes(supplier.status)) return fail(400, { message: `Applications in ${supplier.status.replaceAll('_', ' ').toLowerCase()} status cannot be reviewed.` });
    const evaluationForm = (documents || []).find((document) => document.document_type === 'EVALUATION_FORM');
    if (['APPROVED','REJECTED'].includes(decision) && !evaluationForm) return fail(400, { message: 'Upload the Supplier Evaluation Form before approving or rejecting.' });
    const unverified = (documents || []).filter((document) => document.document_type !== 'EVALUATION_FORM' && document.verification_status !== 'VERIFIED');
    if (decision === 'APPROVED' && unverified.length) return fail(400, { message: `Verify all supplier documents before approval. ${unverified.length} document(s) remain outstanding.` });
    const now = new Date().toISOString();
    const updateData: Record<string, unknown> = { status: decision, reviewed_at: now, reviewed_by: admin.id, updated_at: now, admin_notes: notes, info_request_message: decision === 'NEED_MORE_INFO' ? reason : null, rejection_reason: decision === 'REJECTED' ? reason : null };
    const { error: updateError } = await service.from('suppliers').update(updateData).eq('id', params.id);
    if (updateError) return fail(400, { message: updateError.message });
    const action = decision === 'APPROVED' ? 'SUPPLIER_APPROVED' : decision === 'REJECTED' ? 'SUPPLIER_REJECTED' : 'SUPPLIER_MORE_INFO_REQUESTED';
    const description = decision === 'APPROVED'
      ? `Approved supplier ${supplier.company_name}.`
      : decision === 'REJECTED'
        ? `Rejected supplier ${supplier.company_name}: ${reason}`
        : `Requested more information from ${supplier.company_name}: ${reason}`;
    const auditError = await writeAdminAudit(service, admin, action, 'supplier', params.id, supplier.company_name, description, {
      previous_status: supplier.status,
      new_status: decision,
      internal_notes: notes,
      reason
    });
    if (auditError) return fail(500, { message: `The decision was saved, but its audit entry could not be recorded: ${auditError.message}` });
    await service.from('notifications').insert({ recipient_id: params.id, recipient_type: 'vendor', type: 'supplier_status_change', title: decision === 'APPROVED' ? 'Application approved' : decision === 'REJECTED' ? 'Application rejected' : 'More information required', message: reason || `Your supplier application is now ${decision.replaceAll('_', ' ').toLowerCase()}.`, action_url: '/vendor/dashboard', resource_type: 'supplier', resource_id: params.id, send_email: true });
    return { success: true, message: `Supplier moved to ${decision.replaceAll('_',' ').toLowerCase()}.` };
  },
  verifyDocument: async ({ request, locals }) => {
    const admin = await requireAdmin(locals);
    const form = await request.formData();
    const documentId = String(form.get('document_id') || '');
    const decision = String(form.get('decision') || '');
    const comments = String(form.get('comments') || '').trim() || null;
    const expiryDate = String(form.get('expiry_date') || '').trim() || null;
    if (!['VERIFIED', 'REJECTED'].includes(decision)) return fail(400, { message: 'Choose Verify or Reject.' });
    if (decision === 'REJECTED' && (!comments || comments.length < 5)) return fail(400, { message: 'Enter a rejection reason of at least 5 characters.' });
    const { error: updateError } = await locals.supabase.rpc('verify_document_baas', {
      p_document_id: documentId, p_decision: decision, p_comments: comments, p_expiry_date: expiryDate
    });
    if (updateError) {
      // Compatibility fallback for deployments that have not yet applied the
      // audit-details migration. The verification itself must not be blocked.
      if (updateError.message.toLowerCase().includes('audit_logs') || updateError.message.toLowerCase().includes('details')) {
        const { url, serviceRoleKey } = getServiceSupabaseConfig();
        const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
        const { error: directError } = await service.from('documents').update({
          verification_status: decision, verification_comments: comments,
          expiry_date: expiryDate, verified_at: new Date().toISOString(), verified_by: admin.id
        }).eq('id', documentId);
        if (directError) return fail(400, { message: directError.message });
        await writeAdminAudit(service, admin, decision === 'VERIFIED' ? 'DOCUMENT_VERIFIED' : 'DOCUMENT_REJECTED', 'document', documentId, documentId, decision === 'VERIFIED' ? 'Verified a supplier document.' : `Rejected a supplier document: ${comments || 'No reason supplied.'}`, { decision, comments, expiry_date: expiryDate });
      } else return fail(400, { message: updateError.message });
    }
    return { success: true, message: 'Document verification updated.' };
  },
  bulkVerifyDocuments: async ({ locals, params }) => {
    const admin = await requireAdmin(locals);
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createServiceClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const { data: pending, error: fetchError } = await service.from('documents').select('id').eq('supplier_id', params.id).eq('verification_status', 'PENDING').eq('is_archived', false);
    if (fetchError) return fail(400, { message: fetchError.message });
    if (!pending?.length) return { success: true, message: 'There are no pending documents to verify.' };
    const ids = pending.map((document) => document.id);
    const { error: updateError } = await service.from('documents').update({ verification_status: 'VERIFIED', verified_at: new Date().toISOString(), verified_by: admin.id }).in('id', ids);
    if (updateError) return fail(400, { message: updateError.message });
    const auditError = await writeAdminAudit(service, admin, 'DOCUMENTS_BULK_VERIFIED', 'supplier', params.id, params.id, `Verified ${ids.length} supplier document(s) in bulk.`, { document_ids: ids });
    if (auditError) return fail(500, { message: `Documents were verified, but the audit entry could not be recorded: ${auditError.message}` });
    return { success: true, message: `${ids.length} document(s) verified.` };
  },
  recordEvidence: async ({ request, locals, params }) => {
    const admin = await requireAdmin(locals);
    const form = await request.formData();
    const documentType = String(form.get('document_type') || '');
    const path = String(form.get('path') || '');
    const fileName = String(form.get('file_name') || '');
    const fileSize = Number(form.get('file_size') || 0);
    const validPath = path.startsWith(`${params.id}/${documentType}/`) && !path.includes('..');
    if (!['EVALUATION_FORM', 'SUSPENSION_EVIDENCE'].includes(documentType) || !validPath || !fileName.toLowerCase().endsWith('.pdf') || fileName.length > 255 || fileSize <= 0 || fileSize > 5 * 1024 * 1024) return fail(400, { message: 'Invalid evidence details.' });
    const { url, serviceRoleKey } = getServiceSupabaseConfig();
    const service = createServiceClient(url, serviceRoleKey, { auth: { persistSession: false } });
    const { data: supplier, error: supplierError } = await service.from('suppliers').select('id,status').eq('id', params.id).single();
    if (supplierError || !supplier) return fail(404, { message: 'Supplier not found.' });
    const allowedStatuses = documentType === 'EVALUATION_FORM' ? ['SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO'] : ['APPROVED', 'COMPLIANCE_REQUIRED', 'SUSPENDED'];
    if (!allowedStatuses.includes(supplier.status)) return fail(400, { message: 'This evidence type cannot be uploaded in the supplier’s current status.' });
    const pathParts = path.split('/');
    const objectName = pathParts.pop() || '';
    const { data: storedObjects, error: storageError } = await service.storage.from('supplier-documents').list(pathParts.join('/'), { search: objectName, limit: 2 });
    const storedObject = storedObjects?.find((object) => object.name === objectName);
    if (storageError || !storedObject) return fail(400, { message: 'The uploaded evidence object could not be verified.' });
    const storedSize = Number((storedObject.metadata as Record<string, unknown> | null)?.size || fileSize);
    if (storedSize !== fileSize) return fail(400, { message: 'The uploaded evidence metadata does not match the stored file.' });
    await service.from('documents').update({ is_archived: true, archived_at: new Date().toISOString() }).eq('supplier_id', params.id).eq('document_type', documentType).eq('is_archived', false);
    const { data: document, error: insertError } = await service.from('documents').insert({ supplier_id: params.id, document_type: documentType, s3_key: path, file_name: fileName, file_size: fileSize, content_type: 'application/pdf', verification_status: 'VERIFIED', verification_comments: 'Uploaded by procurement', uploaded_at: new Date().toISOString(), verified_at: new Date().toISOString(), verified_by: admin.id, uploaded_by: admin.id, is_archived: false }).select('id').single();
    if (insertError || !document) return fail(400, { message: insertError?.message || 'Could not save evidence.' });
    const auditError = await writeAdminAudit(service, admin, `${documentType}_UPLOADED`, 'document', document.id, fileName, `Uploaded ${documentType === 'EVALUATION_FORM' ? 'the supplier evaluation form' : 'suspension evidence'} for supplier ${params.id}.`, { supplier_id: params.id, file_name: fileName, document_type: documentType });
    if (auditError) return fail(500, { message: `The evidence was uploaded, but the audit entry could not be recorded: ${auditError.message}` });
    return { success: true, message: 'Evidence uploaded.' };
  },
  suspension: async ({ request, locals, params }) => {
    await requireAdmin(locals, ['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER']);
    const form = await request.formData();
    const mode = String(form.get('mode') || '');
    const reason = String(form.get('reason') || '').trim();
    const { error: rpcError } = await locals.supabase.rpc(mode === 'suspend' ? 'suspend_supplier_baas' : 'unsuspend_supplier_baas', {
      p_supplier_id: params.id, ...(mode === 'suspend' ? { p_reason: reason || 'Suspended by procurement' } : {})
    });
    if (rpcError) return fail(400, { message: rpcError.message });
    return { success: true, message: mode === 'suspend' ? 'Supplier suspended.' : 'Supplier restored.' };
  }
};
