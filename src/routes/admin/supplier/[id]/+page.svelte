<script lang="ts">
  import { deserialize, enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import AdminShell from '$lib/components/AdminShell.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import { formatDate, formatDateTime, statusLabel } from '$lib/constants';
  import { getSupabase } from '$lib/supabase';
  import { ArrowLeft, Download, Mail, Phone, MapPin, Globe, FileCheck2, ShieldBan, Upload, CheckCircle2, AlertTriangle } from '@lucide/svelte';
  let { data, form }: { data: any; form?: { message?: string; success?: boolean } } = $props();
  let tab = $state('overview');
  let submitting = $state(false);
  let evidenceFile = $state<HTMLInputElement | null>(null);
  let evidenceUploading = $state(false);
  let bulkVerifying = $state(false);
  let rejectingDocument = $state<string | null>(null);
  let reviewAction = $state<'REJECTED' | 'NEED_MORE_INFO' | null>(null);
  let localToast = $state<{ message: string; success: boolean } | null>(null);
  let localToastTimer: ReturnType<typeof setTimeout> | undefined;
  function showToast(message: string, success = false) {
    localToast = { message, success };
    if (localToastTimer) clearTimeout(localToastTimer);
    localToastTimer = setTimeout(() => { localToast = null; }, 5000);
  }
  const canDecide = $derived(['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(data.admin.role));
  const evaluationForm = $derived(data.documents.find((document: any) => document.document_type === 'EVALUATION_FORM'));
  const mandatoryRequirements = $derived((data.requirements || []).filter((item: any) => item.is_mandatory));
  const missingRequirements = $derived(mandatoryRequirements.filter((item: any) => !item.is_satisfied));
  const unverifiedDocuments = $derived(data.documents.filter((document: any) => document.document_type !== 'EVALUATION_FORM' && !document.is_archived && document.verification_status !== 'VERIFIED'));
  async function viewDocument(document: any) {
    const { data: signed, error } = await getSupabase().storage.from('supplier-documents').createSignedUrl(document.s3_key, 300);
    if (error) showToast(error.message); else window.open(signed.signedUrl, '_blank', 'noopener');
  }
  async function uploadEvidence() {
    const file = evidenceFile?.files?.[0];
    if (!file) return showToast('Choose a PDF file first.');
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return showToast('Evidence must be a PDF file.');
    if (file.size > 5 * 1024 * 1024) return showToast('Files must be 5 MB or smaller.');
    evidenceUploading = true;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${data.supplier.id}/EVALUATION_FORM/${crypto.randomUUID()}-${safeName}`;
    const db = getSupabase();
    try {
      const { error: uploadError } = await db.storage.from('supplier-documents').upload(path, file, { contentType: 'application/pdf' });
      if (uploadError) return showToast(uploadError.message);
      const payload = new FormData();
      payload.set('document_type', 'EVALUATION_FORM');
      payload.set('path', path);
      payload.set('file_name', file.name);
      payload.set('file_size', String(file.size));
      const response = await fetch('?/recordEvidence', { method: 'POST', body: payload });
      const result = deserialize(await response.text());
      if (result.type === 'failure' || result.type === 'error') {
        await db.storage.from('supplier-documents').remove([path]);
        const message = result.type === 'failure'
          ? (result.data as { message?: string } | undefined)?.message
          : (result.error as { message?: string } | undefined)?.message;
        return showToast(message || 'Evidence could not be saved.');
      }
      if (evidenceFile) evidenceFile.value = '';
      await invalidateAll();
      showToast('Supplier evaluation form uploaded successfully.', true);
    } finally {
      evidenceUploading = false;
    }
  }
</script>

<AdminShell profile={data.admin}>
  {#if localToast}<div class:error-toast={!localToast.success} class:success-toast={localToast.success} class="supplier-toast" role="status">{localToast.message}</div>{/if}
  <div class="page">
    <div class="container stack">
      <a class="cluster small muted" href="/admin/suppliers"><ArrowLeft size={16}/> Back to suppliers</a>
      <section class="card card-pad">
        <div class="page-head" style="margin:0">
          <div><div class="cluster"><h1>{data.supplier.company_name}</h1><StatusBadge value={data.supplier.status}/></div><p class="muted">{statusLabel(data.supplier.business_category)} · Registered {formatDate(data.supplier.created_at)}</p></div>
          <div class="cluster"><a class="btn secondary" href={`mailto:${data.supplier.email}`}><Mail size={16}/> Contact</a></div>
        </div>
      </section>
      {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
      <nav class="tabs card">
        {#each [['overview','Overview'],['documents','Documents'],['people','People & references'],['history','History'],['review','Review']] as [value,label]}<button class:active={tab === value} onclick={() => tab = value}>{label}</button>{/each}
      </nav>

      {#if tab === 'overview'}
        <div class="grid-3">
          <section class="card card-pad" style="grid-column:span 2">
            <h2 class="card-title">Business profile</h2>
            <dl class="details">
              <div><dt>Registration number</dt><dd>{data.supplier.registration_number || '—'}</dd></div>
              <div><dt>Tax ID</dt><dd>{data.supplier.tax_id || '—'}</dd></div>
              <div><dt>Years in business</dt><dd>{data.supplier.years_in_business ?? '—'}</dd></div>
              <div><dt>Business size</dt><dd>{data.supplier.business_size || '—'}</dd></div>
              <div><dt>Employees</dt><dd>{data.supplier.employee_count ?? '—'}</dd></div>
              <div><dt>Supplier type</dt><dd>{data.supplier.is_small_scale_farmer ? 'Small-scale farmer' : data.supplier.country === 'Zimbabwe' ? 'Local supplier' : 'Foreign supplier'}</dd></div>
            </dl>
            <h3 style="margin-top:25px">Registered categories</h3>
            <div class="cluster" style="margin-top:10px">{#each data.categories as item}<span class="badge">{statusLabel(item.category)}</span>{/each}</div>
          </section>
          <section class="card card-pad stack">
            <h2 class="card-title">Primary contact</h2>
            <div><strong>{data.supplier.contact_person_name}</strong><div class="small muted">{data.supplier.contact_person_title}</div></div>
            <a class="cluster small" href={`mailto:${data.supplier.email}`}><Mail size={16}/>{data.supplier.email}</a>
            <a class="cluster small" href={`tel:${data.supplier.phone}`}><Phone size={16}/>{data.supplier.phone || '—'}</a>
            <div class="cluster small"><MapPin size={16}/><span>{data.supplier.street_address}<br/>{data.supplier.city}, {data.supplier.state_province}<br/>{data.supplier.country}</span></div>
            {#if data.supplier.website}<a class="cluster small" href={data.supplier.website} target="_blank" rel="noreferrer"><Globe size={16}/>{data.supplier.website}</a>{/if}
          </section>
        </div>
      {:else if tab === 'documents'}
        <section class="card card-pad stack">
          <div class="split"><div><h2 class="card-title">Requirements assessment</h2><p class="small muted">Mandatory statutory and category groups</p></div><StatusBadge value={missingRequirements.length ? 'INCOMPLETE' : 'COMPLETE'}/></div>
          <div class="requirement-grid">
            {#each mandatoryRequirements as requirement}
              <div class="requirement"><div>{#if requirement.is_satisfied}<CheckCircle2 size={17} color="var(--success)"/>{:else}<AlertTriangle size={17} color="var(--danger)"/>{/if}</div><div><strong>{requirement.label}</strong><div class="small muted">{requirement.options.map((item: any) => item.label).join(' or ')}</div></div></div>
            {/each}
          </div>
        </section>
        <div class="card card-pad bulk-actions"><div><strong>Bulk document operations</strong><p class="small muted">Verify all currently pending documents after reviewing the uploaded evidence.</p></div><form method="POST" action="?/bulkVerifyDocuments" use:enhance={() => { bulkVerifying = true; return async ({ update }) => { await update(); bulkVerifying = false; }; }}><button class="btn" disabled={!canDecide || bulkVerifying}>{#if bulkVerifying}<span class="spinner" aria-hidden="true"></span> Verifying…{:else}Verify all pending{/if}</button></form></div>
        <div class="card table-wrap"><table><thead><tr><th>Document</th><th>Uploaded</th><th>Expiry</th><th>Verification</th><th>Actions</th></tr></thead><tbody>
          {#each data.documents as document}
            <tr><td><strong>{statusLabel(document.document_type)}</strong><div class="small muted">{document.file_name}</div>{#if document.verification_comments}<div class="small" style="color:var(--danger)">{document.verification_comments}</div>{/if}</td><td>{formatDate(document.uploaded_at)}</td><td>{formatDate(document.expiry_date)}</td><td><StatusBadge value={document.verification_status}/></td><td><div class="document-actions"><button class="btn secondary sm" onclick={() => viewDocument(document)}><Download size={14}/> View</button>{#if document.verification_status === 'PENDING'}<div class="button-row"><form method="POST" action="?/verifyDocument" use:enhance><input type="hidden" name="document_id" value={document.id}/><input type="hidden" name="decision" value="VERIFIED"/><input type="hidden" name="expiry_date" value={document.expiry_date || ''}/><button class="btn success sm" disabled={!canDecide}><CheckCircle2 size={14}/> Verify</button></form><button class="btn danger sm" disabled={!canDecide} onclick={() => rejectingDocument = rejectingDocument === document.id ? null : document.id}>Reject</button></div>{#if rejectingDocument === document.id}<form class="reject-form" method="POST" action="?/verifyDocument" use:enhance><input type="hidden" name="document_id" value={document.id}/><input type="hidden" name="decision" value="REJECTED"/><textarea name="comments" required minlength="5" placeholder="Reason for rejection"></textarea><button class="btn danger sm" disabled={!canDecide}>Confirm rejection</button></form>{/if}{/if}</div></td></tr>
          {:else}<tr><td colspan="5"><EmptyState title="No documents uploaded"/></td></tr>{/each}
        </tbody></table></div>
      {:else if tab === 'people'}
        <div class="grid-2">
          <section class="card card-pad"><h2 class="card-title">Directors and key people</h2><div class="stack" style="margin-top:16px">{#each data.people as person}<div class="card card-pad"><strong>{person.full_name}</strong><div class="small muted">{statusLabel(person.role)} · {statusLabel(person.gender)} · Born {formatDate(person.date_of_birth)}</div></div>{:else}<EmptyState title="No key people"/>{/each}</div></section>
          <section class="card card-pad"><h2 class="card-title">Trade references</h2><div class="stack" style="margin-top:16px">{#each data.references as reference}<div class="card card-pad"><strong>{reference.company_name}</strong><div>{reference.contact_person_name}</div><div class="small muted">{reference.email} · {reference.phone}</div><div class="small">{reference.service_product || reference.relationship}</div></div>{:else}<EmptyState title="No trade references"/>{/each}</div></section>
        </div>
      {:else if tab === 'history'}
        <section class="card card-pad"><h2 class="card-title">Application timeline</h2><div class="timeline">{#each data.timeline as event}<article><i></i><div><div class="cluster"><StatusBadge value={event.new_status || event.status}/><span class="small muted">{formatDateTime(event.created_at)}</span></div><p>{event.reason || event.notes || `Status changed from ${statusLabel(event.old_status)}.`}</p></div></article>{:else}<EmptyState title="No status history"/>{/each}</div></section>
      {:else if tab === 'review'}
        <div class="grid-2">
          <section class="card card-pad stack decision-card">
            <div><FileCheck2/><h2 style="margin-top:12px">Application decision</h2><p class="muted">Upload the evaluation evidence first, then choose the appropriate decision.</p></div>
            {#if !canDecide}<div class="alert info">A Procurement Manager or System Administrator must make application decisions.</div>{/if}
            {#if !evaluationForm}<div class="alert info"><strong>Step 1: Upload the Supplier Evaluation Form.</strong><br/>Decision controls will appear after the evidence is saved.</div>{:else}
              <div class="alert success"><CheckCircle2 size={18}/><span><strong>Evaluation form ready</strong><br/>{evaluationForm.file_name}</span></div>
              {#if missingRequirements.length}<div class="alert error"><strong>{missingRequirements.length} mandatory requirement(s) are outstanding.</strong><br/>{missingRequirements.map((item: any) => item.label).join(', ')}</div>{/if}
              {#if unverifiedDocuments.length}<div class="alert error"><strong>{unverifiedDocuments.length} uploaded document(s) still require verification.</strong><br/>Complete document verification before approval.</div>{/if}
            {/if}
            {#if evaluationForm}<div class="decision-buttons"><form method="POST" action="?/review" use:enhance><input type="hidden" name="decision" value="APPROVED"/><button class="btn success" disabled={submitting || !canDecide || missingRequirements.length > 0 || unverifiedDocuments.length > 0}>Approve supplier</button></form><button class="btn danger" disabled={!canDecide} onclick={() => reviewAction = reviewAction === 'REJECTED' ? null : 'REJECTED'}>Reject supplier</button><button class="btn secondary" disabled={!canDecide} onclick={() => reviewAction = reviewAction === 'NEED_MORE_INFO' ? null : 'NEED_MORE_INFO'}>Request more information</button>{#if ['APPROVED','COMPLIANCE_REQUIRED'].includes(data.supplier.status)}<a class="btn danger outline" href="#supplier-suspension">Suspend supplier</a>{/if}</div>{/if}
            {#if evaluationForm && reviewAction}<form class="stack decision-reason" method="POST" action="?/review" use:enhance={() => { submitting = true; return async ({ update }) => { await update(); submitting = false; }; }}><input type="hidden" name="decision" value={reviewAction}/><div class="field"><label for="decision_reason">{reviewAction === 'REJECTED' ? 'Rejection reason' : 'Information required from supplier'}</label><textarea id="decision_reason" name="reason" minlength="10" required placeholder={reviewAction === 'REJECTED' ? 'Explain why this application is being rejected' : 'Clearly list the information or corrections required'}></textarea></div><div class="field"><label for="notes">Internal notes (optional)</label><textarea id="notes" name="notes"></textarea></div><button class:danger={reviewAction === 'REJECTED'} class="btn" disabled={submitting}>{submitting ? 'Saving…' : reviewAction === 'REJECTED' ? 'Confirm rejection' : 'Send information request'}</button></form>{/if}
          </section>
          <div class="stack evidence-column">
            <section class="card card-pad stack">
              <div><Upload/><h2 style="margin-top:12px">Procurement evidence</h2><p class="muted">Evaluation evidence is mandatory for final onboarding decisions.</p></div>
              <div class="alert info"><strong>Step 1</strong><br/>Upload the completed Supplier Evaluation Form as a PDF. The application decision buttons will unlock after it is saved.</div>
              <div class="field"><label for="evidence_file">PDF file</label><input id="evidence_file" bind:this={evidenceFile} type="file" accept="application/pdf,.pdf"/></div>
              <button class="btn secondary" onclick={uploadEvidence} disabled={evidenceUploading}><Upload size={16}/>{evidenceUploading ? 'Uploading…' : 'Upload evidence'}</button>
            </section>
            {#if ['APPROVED','COMPLIANCE_REQUIRED','SUSPENDED'].includes(data.supplier.status)}
              <form id="supplier-suspension" class="card card-pad stack" method="POST" action="?/suspension" use:enhance>
                <div><ShieldBan/><h2 style="margin-top:12px">Supplier suspension</h2><p class="muted">Pause supplier eligibility where risk or compliance requires it.</p></div>
                {#if data.supplier.status === 'SUSPENDED'}
                  <div class="alert error">{data.supplier.suspension_reason || 'Supplier is suspended.'}</div>
                  <input type="hidden" name="mode" value="unsuspend"/><button class="btn success" disabled={!canDecide}>Restore supplier</button>
                {:else}
                  <input type="hidden" name="mode" value="suspend"/><div class="field"><label for="suspension_reason">Suspension reason</label><textarea id="suspension_reason" name="reason" minlength="10" required></textarea></div><button class="btn danger" disabled={!canDecide}>Suspend supplier</button>
                {/if}
              </form>
            {/if}
          </div>
        </div>
      {/if}
    </div>
  </div>
</AdminShell>

<style>
  .tabs{display:flex;overflow:auto}.tabs button{border:0;background:transparent;padding:13px 17px;white-space:nowrap;font-weight:700;color:var(--muted);border-bottom:3px solid transparent;cursor:pointer}.tabs button.active{color:var(--blue);border-color:var(--blue)}
  .details{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin:20px 0 0}.details div{border-bottom:1px solid var(--line);padding-bottom:12px}.details dt{color:var(--muted);font-size:.76rem;margin-bottom:4px}.details dd{margin:0;font-weight:700}
  .timeline{margin-top:20px}.timeline article{display:grid;grid-template-columns:20px 1fr;gap:12px;position:relative;padding-bottom:20px}.timeline article::before{content:'';position:absolute;left:7px;top:13px;bottom:0;border-left:2px solid var(--line)}.timeline i{width:16px;height:16px;background:var(--blue-2);border:4px solid #dff4fc;border-radius:50%;z-index:1}
  .requirement-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.requirement{display:grid;grid-template-columns:22px 1fr;gap:8px;padding:10px;border:1px solid var(--line);border-radius:9px}
  .supplier-toast{position:fixed;right:24px;top:88px;z-index:100;max-width:min(440px,calc(100vw - 40px));padding:13px 17px;border-radius:10px;color:#fff;font-size:.84rem;font-weight:700;box-shadow:0 12px 30px rgba(10,30,50,.2)}.success-toast{background:#28724c}.error-toast{background:#b92d32}.spinner{display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:spin .7s linear infinite;vertical-align:-2px}@keyframes spin{to{transform:rotate(360deg)}}.bulk-actions{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:16px 0}.bulk-actions p{margin:4px 0 0}.document-actions{display:grid;gap:8px;min-width:230px}.button-row{display:flex;gap:8px}.reject-form{display:grid;gap:8px}.reject-form textarea{min-height:62px}
  .evidence-column{order:1;grid-column:1/-1}.decision-card{order:2;grid-column:1/-1}.decision-buttons{display:flex;flex-wrap:wrap;gap:10px}.decision-buttons form{display:contents}.decision-reason{margin-top:4px;padding-top:16px;border-top:1px solid var(--line)}
  @media(max-width:700px){.details{grid-template-columns:1fr}.grid-3>section{grid-column:span 1!important}}
</style>
