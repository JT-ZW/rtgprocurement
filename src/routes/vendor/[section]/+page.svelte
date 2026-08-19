<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import VendorHeader from '$lib/components/VendorHeader.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import { formatDate, formatDateTime, statusLabel } from '$lib/constants';
  import { getSupabase } from '$lib/supabase';
  import type { DocumentRequirementGroup, DocumentRequirementOption } from '$lib/types';
  import {
    FileText, Upload, Clock3, CheckCircle2, AlertTriangle, UserRound,
    MessageSquare, HelpCircle, Send, Download, Trash2
  } from '@lucide/svelte';
  let { data, form }: { data: any; form?: { message?: string; success?: boolean } } = $props();
  let uploading = $state('');
  let expiryDate = $state('');
  let documentType = $state('');
  let fileInput = $state<HTMLInputElement | null>(null);
  let selectedThread = $state<any>(null);
  let messageText = $state('');
  let newSubject = $state('');
  const db = () => getSupabase();
  const quickLinks = [
    { href: '/vendor/profile', icon: UserRound, label: 'Company profile' },
    { href: '/vendor/documents', icon: FileText, label: 'Documents' },
    { href: '/vendor/messages', icon: MessageSquare, label: 'Messages' },
    { href: '/vendor/help', icon: HelpCircle, label: 'Help & support' }
  ];
  function uniqueDocumentOptions(groups: DocumentRequirementGroup[]) {
    const options = new Map<string, DocumentRequirementOption>();
    for (const group of groups) for (const option of group.options) options.set(option.document_type, option);
    return [...options.values()];
  }
  const activeDocuments = $derived(data.documents || []);
  const requirements = $derived((data.requirements || []) as DocumentRequirementGroup[]);
  const mandatoryRequirements = $derived(requirements.filter((group) => group.is_mandatory));
  const documentOptions = $derived(uniqueDocumentOptions(requirements));
  const selectedOption = $derived(documentOptions.find((option) => option.document_type === documentType));
  const completeness = $derived(mandatoryRequirements.length
    ? Math.round(mandatoryRequirements.filter((group) => group.is_satisfied).length / mandatoryRequirements.length * 100)
    : 0);

  async function uploadDocument() {
    const file = fileInput?.files?.[0];
    if (!file || !documentType) return alert('Choose a document type and file.');
    if (file.size > 5 * 1024 * 1024) return alert('Files must be 5 MB or smaller.');
    const extension = file.name.toLowerCase().split('.').pop();
    const contentType = file.type || (extension === 'pdf' ? 'application/pdf' : extension === 'png' ? 'image/png' : extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : '');
    if (!['application/pdf','image/jpeg','image/png'].includes(contentType)) return alert('Only PDF, JPG, and PNG files are accepted.');
    if (selectedOption?.requires_expiry && !expiryDate) return alert('Enter the expiry date printed on this document.');
    uploading = documentType;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${data.supplier.id}/${documentType}/${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await db().storage.from('supplier-documents').upload(path, file, { contentType, upsert: false });
    if (uploadError) { uploading = ''; return alert(uploadError.message); }
    const { error } = await db().rpc('replace_supplier_document_baas', {
      p_document_type: documentType, p_s3_key: path, p_file_name: file.name,
      p_file_size: file.size, p_content_type: contentType, p_expiry_date: expiryDate || null
    });
    uploading = '';
    if (error) {
      await db().storage.from('supplier-documents').remove([path]);
      alert(error.message);
    } else { documentType = ''; expiryDate = ''; if (fileInput) fileInput.value = ''; await invalidateAll(); }
  }
  async function viewDocument(document: any) {
    const { data: signed, error } = await db().storage.from('supplier-documents').createSignedUrl(document.s3_key, 300);
    if (error) alert(error.message); else window.open(signed.signedUrl, '_blank', 'noopener');
  }
  async function deleteDocument(document: any) {
    if (!confirm(`Delete ${document.file_name}?`)) return;
    const { data: objectPath, error } = await db().rpc('delete_supplier_document_baas', { p_document_id: document.id });
    if (!error && objectPath) await db().storage.from('supplier-documents').remove([String(objectPath)]);
    if (error) alert(error.message); else await invalidateAll();
  }
  async function createThread() {
    if (!newSubject.trim()) return;
    const { data: thread, error } = await db().from('message_threads').insert({
      supplier_id: data.supplier.id, subject: newSubject.trim(), priority: 'normal', is_archived: false
    }).select().single();
    if (error) alert(error.message); else { newSubject = ''; selectedThread = thread; await invalidateAll(); }
  }
  async function sendMessage() {
    if (!selectedThread || !messageText.trim()) return;
    const { error } = await db().from('messages').insert({
      thread_id: selectedThread.id, message_text: messageText.trim(), sender_type: 'vendor',
      sender_id: data.supplier.id, sender_name: data.supplier.contact_person_name,
      read_by_vendor: true, read_by_admin: false
    });
    if (error) alert(error.message); else { messageText = ''; await invalidateAll(); }
  }
</script>

<VendorHeader company={data.supplier.company_name} supplierId={data.supplier.id}/>
<main class="page">
  <div class="container stack">
    {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
    {#if data.section === 'dashboard'}
      <div class="page-head"><div><p class="eyebrow">Supplier workspace</p><h1>Welcome, {data.supplier.contact_person_name?.split(' ')[0]}</h1><p class="muted">{data.supplier.company_name}</p></div><StatusBadge value={data.supplier.status}/></div>
      {#if data.supplier.status === 'INCOMPLETE'}
        <div class="alert info split"><span>Your application is still in progress. Complete your profile and upload the required documents before submitting.</span><a class="btn sm" href="/vendor/documents">Continue application</a></div>
      {:else if data.supplier.status === 'NEED_MORE_INFO'}
        <div class="alert error"><strong>Procurement needs more information.</strong><br/>{data.supplier.info_request_message || 'Please review your application and messages.'}</div>
      {/if}
      <div class="grid-4">
        <article class="card stat"><FileText/><strong>{activeDocuments.length}</strong><span>Documents uploaded</span></article>
        <article class="card stat"><CheckCircle2/><strong>{activeDocuments.filter((d:any)=>d.verification_status==='VERIFIED').length}</strong><span>Verified documents</span></article>
        <article class="card stat"><Clock3/><strong>{activeDocuments.filter((d:any)=>d.verification_status==='PENDING').length}</strong><span>Awaiting verification</span></article>
        <article class="card stat"><AlertTriangle/><strong>{activeDocuments.filter((d:any)=>d.expiry_date && new Date(d.expiry_date)<new Date(Date.now()+30*86400000)).length}</strong><span>Expiry attention</span></article>
      </div>
      <div class="grid-2">
        <section class="card card-pad stack">
          <div class="split"><div><h2 class="card-title">Application readiness</h2><p class="small muted">Mandatory statutory and category requirements</p></div><strong>{completeness}%</strong></div>
          <div class="progress"><i style:width={`${completeness}%`}></i></div>
          <div class="stack">
            {#each requirements as requirement}
              <div class="requirement-row">
                <div><strong>{requirement.label}</strong><div class="small muted">{requirement.scope === 'CATEGORY' ? statusLabel(requirement.category) : 'Statutory'} · {requirement.options.map((item) => item.label).join(' or ')}</div></div>
                {#if requirement.is_satisfied}<span class="badge active">✓ Uploaded</span>{:else if requirement.is_mandatory}<span class="badge rejected">Required</span>{:else}<span class="badge">Recommended</span>{/if}
              </div>
            {/each}
          </div>
          {#if ['INCOMPLETE','NEED_MORE_INFO'].includes(data.supplier.status)}
            <form method="POST" action="?/submitApplication" use:enhance><button class="btn" disabled={completeness < 100}>Submit application for review</button></form>
          {/if}
        </section>
        <section class="card card-pad">
          <h2 class="card-title">Application timeline</h2>
          <div class="timeline">{#each (data.timeline || []).slice(0,6) as event}<article><i></i><div><StatusBadge value={event.new_status || event.status}/><div class="small muted">{formatDateTime(event.created_at)}</div><p class="small">{event.reason || event.notes || 'Application status updated.'}</p></div></article>{:else}<EmptyState title="Application started" message="Your milestones will appear as the application progresses."/>{/each}</div>
        </section>
      </div>
      <div class="grid-4">
        {#each quickLinks as link}
          {@const Icon = link.icon}
          <a class="card card-pad split" href={link.href}><div><strong>{link.label}</strong><div class="small muted">Open workspace</div></div><Icon/></a>
        {/each}
      </div>
    {:else if data.section === 'documents'}
      <div class="page-head"><div><p class="eyebrow">Compliance files</p><h1>Documents</h1><p class="muted">Upload statutory and category-specific supplier evidence.</p></div></div>
      <section class="card card-pad stack">
        <h2 class="card-title">Upload or replace a document</h2>
        <div class="grid-3">
          <div class="field"><label for="document_type">Document type</label><select id="document_type" bind:value={documentType}><option value="">Select type</option>{#each documentOptions as option}<option value={option.document_type}>{option.label}</option>{/each}<option value="DEALERSHIP_CERTIFICATE">Dealership certificate</option><option value="ADDITIONAL_SUPPORTING_DOCUMENT_1">Additional supporting document</option></select></div>
          <div class="field"><label for="expiry_date">Expiry date {selectedOption?.requires_expiry ? '*' : '(if applicable)'}</label><input id="expiry_date" bind:value={expiryDate} type="date" required={selectedOption?.requires_expiry || false}/>{#if selectedOption?.requires_expiry}<small>Use the expiry date printed on the document.</small>{/if}</div>
          <div class="field"><label for="document_file">PDF, JPG or PNG (max 5 MB)</label><input id="document_file" bind:this={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png"/></div>
        </div>
        <div><button class="btn" onclick={uploadDocument} disabled={!!uploading}><Upload size={17}/>{uploading ? 'Uploading…' : 'Upload document'}</button></div>
      </section>
      <div class="card table-wrap"><table><thead><tr><th>Document</th><th>Uploaded</th><th>Expiry</th><th>Status</th><th></th></tr></thead><tbody>
        {#each activeDocuments as document}<tr><td><strong>{statusLabel(document.document_type)}</strong><div class="small muted">{document.file_name} · {(document.file_size/1024/1024).toFixed(1)} MB</div></td><td>{formatDate(document.uploaded_at)}</td><td>{formatDate(document.expiry_date)}</td><td><StatusBadge value={document.verification_status}/></td><td><div class="cluster"><button class="btn secondary sm" onclick={() => viewDocument(document)}><Download size={14}/> View</button>{#if ['INCOMPLETE','NEED_MORE_INFO'].includes(data.supplier.status)}<button class="btn ghost sm" onclick={() => deleteDocument(document)}><Trash2 size={14}/></button>{/if}</div></td></tr>{:else}<tr><td colspan="5"><EmptyState title="No documents uploaded"/></td></tr>{/each}
      </tbody></table></div>
    {:else if data.section === 'expiry'}
      <div class="page-head"><div><p class="eyebrow">Compliance calendar</p><h1>Document expiry</h1><p class="muted">Plan renewals before documents affect supplier eligibility.</p></div></div>
      <div class="grid-3">
        {#each activeDocuments.filter((d:any)=>d.expiry_date).sort((a:any,b:any)=>a.expiry_date.localeCompare(b.expiry_date)) as document}
          {@const days = Math.ceil((new Date(document.expiry_date).getTime()-Date.now())/86400000)}
          <article class="card card-pad stack"><div class="split"><FileText/><StatusBadge value={days < 0 ? 'EXPIRED' : days <= 30 ? 'EXPIRING' : 'ACTIVE'}/></div><div><h3>{statusLabel(document.document_type)}</h3><p class="small muted">{document.file_name}</p></div><div><strong>{formatDate(document.expiry_date)}</strong><div class="small muted">{days < 0 ? `${Math.abs(days)} days overdue` : `${days} days remaining`}</div></div><a class="btn secondary" href="/vendor/documents">Upload renewal</a></article>
        {:else}<div class="card" style="grid-column:1/-1"><EmptyState title="No dated documents" message="Expiry dates will appear here for certificates that require renewal."/></div>{/each}
      </div>
    {:else if data.section === 'profile'}
      <div class="page-head"><div><p class="eyebrow">Supplier identity</p><h1>Company profile</h1><p class="muted">{['APPROVED','COMPLIANCE_REQUIRED','SUSPENDED'].includes(data.supplier.status) ? 'Changes to an approved record are sent to procurement for review.' : 'Keep your application information accurate and current.'}</p></div></div>
      <form class="card card-pad stack" method="POST" action="?/updateProfile" use:enhance>
        <div class="grid-2">
          {#each [['company_name','Company name','text'],['registration_number','Registration number','text'],['tax_id','Tax ID','text'],['years_in_business','Years in business','number'],['website','Website','url'],['employee_count','Employees','number'],['contact_person_name','Contact person','text'],['contact_person_title','Job title','text'],['phone','Telephone','tel'],['street_address','Street address','text'],['city','City / town','text'],['state_province','Province / state','text'],['postal_code','Postal code','text'],['country','Country','text']] as [name,label,type]}
            <div class="field"><label for={name}>{label}</label><input id={name} {name} {type} value={data.supplier[name] ?? ''}/></div>
          {/each}
        </div>
        <div><button class="btn"><UserRound size={17}/> Save profile changes</button></div>
      </form>
      <section class="card card-pad"><h2 class="card-title">Change request history</h2><div class="table-wrap"><table><thead><tr><th>Requested</th><th>Fields</th><th>Status</th><th>Decision note</th></tr></thead><tbody>{#each data.requests as request}<tr><td>{formatDate(request.created_at)}</td><td>{Object.keys(request.requested_changes || {}).join(', ')}</td><td><StatusBadge value={request.status}/></td><td>{request.review_notes || '—'}</td></tr>{:else}<tr><td colspan="4"><EmptyState title="No change requests"/></td></tr>{/each}</tbody></table></div></section>
    {:else if data.section === 'messages'}
      <div class="page-head"><div><p class="eyebrow">Procurement communication</p><h1>Messages</h1><p class="muted">Ask a question or respond to information requests.</p></div></div>
      <section class="card card-pad"><div class="cluster"><input class="control" bind:value={newSubject} placeholder="Start a new conversation"/><button class="btn" onclick={createThread}>New thread</button></div></section>
      <div class="message-grid">
        <aside class="card thread-list">{#each data.threads as thread}<button class:active={selectedThread?.id===thread.id} onclick={() => selectedThread=thread}><strong>{thread.subject || statusLabel(thread.category)}</strong><span>{formatDateTime(thread.updated_at)}</span></button>{:else}<EmptyState title="No conversations"/>{/each}</aside>
        <section class="card card-pad">{#if selectedThread}<div class="split"><h2>{selectedThread.subject}</h2><StatusBadge value={selectedThread.is_archived ? 'ARCHIVED' : 'ACTIVE'}/></div><div class="conversation">{#each selectedThread.messages || [] as message}<article class:mine={message.sender_type==='vendor'}><p>{message.message_text}</p><small>{message.sender_type} · {formatDateTime(message.created_at)}</small></article>{/each}</div><div class="cluster"><textarea class="control" bind:value={messageText} placeholder="Write your message…"></textarea><button class="btn" onclick={sendMessage}><Send size={17}/> Send</button></div>{:else}<EmptyState title="Choose a conversation"/>{/if}</section>
      </div>
    {:else if data.section === 'help'}
      <div class="page-head"><div><p class="eyebrow">Support</p><h1>Help centre</h1><p class="muted">Answers for common supplier registration questions.</p></div></div>
      <div class="grid-2">
        {#each [
          ['How do I submit my application?','Complete your profile, upload all core documents, then use Submit application on your dashboard.'],
          ['Which file formats can I upload?','The portal accepts PDF, JPG, and PNG files up to 5 MB each.'],
          ['Why is a document pending?','A procurement administrator has not yet completed its verification. You can continue using the portal while it is reviewed.'],
          ['How do I replace an expiring document?','Open Documents, choose the same document type, and upload the renewed file. The previous version is archived automatically.'],
          ['Can I change an approved profile?','Yes. Your proposed changes are sent to procurement and only take effect after approval.'],
          ['How can I contact procurement?','Use the Messages page or email procurement@rtg.co.zw for account access issues.']
        ] as item}<article class="card card-pad"><h3>{item[0]}</h3><p class="muted">{item[1]}</p></article>{/each}
      </div>
    {/if}
  </div>
</main>

<style>
  .progress{height:10px;background:#e7edf1;border-radius:99px;overflow:hidden}.progress i{display:block;height:100%;background:var(--success)}
  .requirement-row{display:flex;justify-content:space-between;gap:14px;align-items:center;border-bottom:1px solid var(--line);padding:9px 0}.requirement-row:last-child{border-bottom:0}
  .timeline article{display:grid;grid-template-columns:18px 1fr;gap:10px;position:relative;padding:10px 0}.timeline i{width:12px;height:12px;border-radius:50%;background:var(--blue-2);margin-top:5px}
  .message-grid{display:grid;grid-template-columns:310px 1fr;gap:18px}.thread-list{max-height:640px;overflow:auto}.thread-list button{width:100%;border:0;border-bottom:1px solid var(--line);padding:15px;background:white;display:grid;gap:5px;text-align:left;cursor:pointer}.thread-list button.active{background:#eaf7fc}.thread-list span{font-size:.78rem;color:var(--muted)}.conversation{height:400px;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:20px 0}.conversation article{max-width:75%;background:#edf1f4;border-radius:10px;padding:10px 13px}.conversation article.mine{align-self:flex-end;background:#ddf2fa}.conversation p{margin:0}.conversation small{color:var(--muted)}
  @media(max-width:800px){.message-grid{grid-template-columns:1fr}.conversation{height:320px}}
</style>
