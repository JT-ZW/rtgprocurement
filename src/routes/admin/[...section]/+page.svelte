<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import AdminShell from '$lib/components/AdminShell.svelte';
  import StatusBadge from '$lib/components/StatusBadge.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import { businessCategories, countries, formatDate, formatDateTime, statusLabel, statuses } from '$lib/constants';
  import { getSupabase } from '$lib/supabase';
  import jsPDF from 'jspdf';
  import autoTable from 'jspdf-autotable';
  import {
    Building2, Clock3, CheckCircle2, AlertTriangle, Search, Plus, Download,
    FileText, Send, Leaf, Users, RefreshCw, Eye, EyeOff, ShieldBan, Tags
  } from '@lucide/svelte';

  let { data, form }: { data: any; form?: { message?: string; success?: boolean } } = $props();
  let search = $state('');
  let status = $state('');
  let inboxView = $state<'ALL' | 'READY' | 'UNDER_REVIEW' | 'NEED_MORE_INFO' | 'INCOMPLETE'>('ALL');
  let listPage = $state(1);
  const pageSize = 10;
  let busy = $state('');
  let selectedThread = $state<any>(null);
  let messageText = $state('');
  let trendView = $state<'monthly' | 'weekly'>('monthly');
  let locationView = $state<'locations' | 'countries'>('locations');
  let reportSearch = $state('');
  let reportCountry = $state('');
  let reportCategory = $state('');
  let reportSize = $state('');
  let expiryFilter = $state('ALL');
  let sustainabilitySearch = $state('');
  let sustainabilitySize = $state('');
  let sustainabilityOwnership = $state('');
  let sustainabilityCertification = $state('');
  let sustainabilityCategoryPage = $state(1);
  let sustainabilityCertificationPage = $state(1);
  let sustainabilityDetailPage = $state(1);
  const sustainabilityCategoryPageSize = 5;
  const sustainabilityCertificationPageSize = 5;
  const sustainabilityDetailPageSize = 10;
  let reportCategoryPage = $state(1);
  let reportPreviewOpen = $state(false);
  let showAdminCreatePassword = $state(false);
  let showVendorManagePassword = $state(false);
  const db = getSupabase();
  const suppliers = $derived((data.suppliers || []).filter((s: any) =>
    (!search || `${s.company_name} ${s.email} ${s.registration_number || ''}`.toLowerCase().includes(search.toLowerCase())) &&
    (!status || s.status === status) &&
    (inboxView === 'ALL' || (inboxView === 'READY' && s.status === 'SUBMITTED') || (inboxView === 'UNDER_REVIEW' && s.status === 'UNDER_REVIEW') || (inboxView === 'NEED_MORE_INFO' && s.status === 'NEED_MORE_INFO') || (inboxView === 'INCOMPLETE' && s.status === 'INCOMPLETE'))
  ));
  const inboxCounts = $derived({ all: (data.suppliers || []).length, ready: (data.suppliers || []).filter((s: any) => s.status === 'SUBMITTED').length, underReview: (data.suppliers || []).filter((s: any) => s.status === 'UNDER_REVIEW').length, moreInfo: (data.suppliers || []).filter((s: any) => s.status === 'NEED_MORE_INFO').length, incomplete: (data.suppliers || []).filter((s: any) => s.status === 'INCOMPLETE').length });
  const supplierPageCount = $derived(Math.max(1, Math.ceil(suppliers.length / pageSize)));
  const pagedSuppliers = $derived(suppliers.slice((listPage - 1) * pageSize, listPage * pageSize));
  const expiryRows = $derived(data.documents || []);
  const filteredExpiryRows = $derived(expiryRows.filter((document: any) => { const days = (new Date(document.expiry_date).getTime() - Date.now()) / 86400000; return expiryFilter === 'ALL' || (expiryFilter === 'EXPIRED' && days < 0) || (expiryFilter === '30' && days >= 0 && days <= 30) || (expiryFilter === '60' && days > 30 && days <= 60) || (expiryFilter === '90' && days > 60 && days <= 90); }));
  const auditRows = $derived(data.logs || []);
  const changeRows = $derived(data.changes || []);
  const adminRows = $derived(data.admins || []);
  const threadRows = $derived(data.threads || []);
  const approvedReport = $derived((data.suppliers || []).filter((supplier: any) => supplier.status === 'APPROVED' && (!reportSearch || `${supplier.company_name} ${supplier.email}`.toLowerCase().includes(reportSearch.toLowerCase())) && (!reportCountry || supplier.country === reportCountry) && (!reportCategory || supplier.business_category === reportCategory) && (!reportSize || supplier.business_size === reportSize)));
  const sustainabilityData = $derived(data.sustainability || { suppliers: [], total: 0, local: 0, womenOwned: 0, youthOwned: 0, farmers: 0, directors: 0, femaleDirectors: 0, youthDirectors: 0, categories: [], sizes: [] });
  const sustainabilityRows = $derived((sustainabilityData.suppliers || []).filter((supplier: any) => (!sustainabilitySearch || `${supplier.company_name} ${supplier.country}`.toLowerCase().includes(sustainabilitySearch.toLowerCase())) && (!sustainabilitySize || supplier.business_size === sustainabilitySize) && (!sustainabilityOwnership || (sustainabilityOwnership === 'WOMEN' ? supplier.women_owned : sustainabilityOwnership === 'YOUTH' ? supplier.youth_owned : supplier.is_small_scale_farmer))));
  const sustainabilityCategoryRows = $derived(sustainabilityData.categoryEvidence || []);
  const sustainabilityCertificationRows = $derived((sustainabilityData.certificationEvidence || []).filter((row: any) => !sustainabilityCertification || row.document_type === sustainabilityCertification));
  const sustainabilityDetailRows = $derived(sustainabilityRows.filter((supplier: any) => !sustainabilityCertification || supplier.documents?.some((document: any) => document.document_type === sustainabilityCertification)));
  const sustainabilityCategoryPageCount = $derived(Math.max(1, Math.ceil(sustainabilityCategoryRows.length / sustainabilityCategoryPageSize)));
  const sustainabilityCertificationPageCount = $derived(Math.max(1, Math.ceil(sustainabilityCertificationRows.length / sustainabilityCertificationPageSize)));
  const sustainabilityDetailPageCount = $derived(Math.max(1, Math.ceil(sustainabilityDetailRows.length / sustainabilityDetailPageSize)));
  const pagedSustainabilityCategories = $derived(sustainabilityCategoryRows.slice((sustainabilityCategoryPage - 1) * sustainabilityCategoryPageSize, sustainabilityCategoryPage * sustainabilityCategoryPageSize));
  const pagedSustainabilityCertifications = $derived(sustainabilityCertificationRows.slice((sustainabilityCertificationPage - 1) * sustainabilityCertificationPageSize, sustainabilityCertificationPage * sustainabilityCertificationPageSize));
  const pagedSustainabilityDetails = $derived(sustainabilityDetailRows.slice((sustainabilityDetailPage - 1) * sustainabilityDetailPageSize, sustainabilityDetailPage * sustainabilityDetailPageSize));
  const reportCategorySummary = $derived((([...new Map(approvedReport.map((supplier: any) => [supplier.business_category || 'OTHER', approvedReport.filter((item: any) => (item.business_category || 'OTHER') === (supplier.business_category || 'OTHER')).length])).entries()]) as [string, number][]).sort((a, b) => b[1] - a[1]));
  const reportSizeSummary = $derived((([...new Map(approvedReport.map((supplier: any) => [supplier.business_size || 'UNCLASSIFIED', approvedReport.filter((item: any) => (item.business_size || 'UNCLASSIFIED') === (supplier.business_size || 'UNCLASSIFIED')).length])).entries()]) as [string, number][]));
  const reportCategoryPageCount = $derived(Math.max(1, Math.ceil(reportCategorySummary.length / 5)));
  const pagedReportCategories = $derived(reportCategorySummary.slice((reportCategoryPage - 1) * 5, reportCategoryPage * 5));
  $effect(() => { search; status; reportSearch; reportCountry; reportCategory; reportSize; sustainabilitySearch; sustainabilitySize; sustainabilityOwnership; sustainabilityCertification; listPage = Math.min(listPage, supplierPageCount); reportCategoryPage = Math.min(reportCategoryPage, reportCategoryPageCount); sustainabilityCategoryPage = Math.min(sustainabilityCategoryPage, sustainabilityCategoryPageCount); sustainabilityCertificationPage = Math.min(sustainabilityCertificationPage, sustainabilityCertificationPageCount); sustainabilityDetailPage = Math.min(sustainabilityDetailPage, sustainabilityDetailPageCount); if (!search && !status) listPage = Math.max(1, listPage); });
  const title = $derived((data.section || '').split('/').map((v: string) => statusLabel(v)).join(' · '));

  async function rpc(name: string, args: Record<string, unknown>, key = name) {
    busy = key;
    const { error } = await db.rpc(name, args);
    busy = '';
    if (error) alert(error.message); else await invalidateAll();
  }
  async function sendMessage() {
    if (!selectedThread || !messageText.trim()) return;
    busy = 'message';
    const { error } = await db.from('messages').insert({
      thread_id: selectedThread.id, message_text: messageText.trim(), sender_type: 'admin',
      sender_id: data.admin.id, sender_name: data.admin.full_name,
      read_by_admin: true, read_by_vendor: false
    });
    busy = '';
    if (error) alert(error.message); else { messageText = ''; await invalidateAll(); }
  }
  async function reviewProfileChange(changeId: string, decision: 'APPROVED' | 'REJECTED') {
    const notes = window.prompt(
      decision === 'APPROVED' ? 'Optional approval note' : 'Explain why these changes are being rejected',
      ''
    );
    if (notes === null) return;
    if (decision === 'REJECTED' && notes.trim().length < 5) return alert('Add a rejection note of at least 5 characters.');
    await rpc('review_profile_change_baas', { p_request_id: changeId, p_decision: decision, p_notes: notes.trim() || null }, changeId);
  }
  function exportSuppliers() {
    const rows = data.section === 'reports' ? approvedReport : data.suppliers || [];
    const fields = ['company_name','email','business_category','status','country','registration_number','tax_id','created_at'];
    const csv = [fields.join(','), ...rows.map((row: any) => fields.map((field) => `"${String(row[field] ?? '').replaceAll('"','""')}"`).join(','))].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `rtg-suppliers-${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  function exportSustainability() {
    const rows = sustainabilityData.certificationEvidence || [];
    const fields = ['category', 'label', 'requirement_level', 'is_mandatory', 'total', 'submitted', 'verified', 'missing', 'coverage'];
    const csv = [fields.join(','), ...rows.map((row: any) => fields.map((field) => `"${String(row[field] ?? '').replaceAll('"', '""')}"`).join(','))].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `rtg-sustainability-metrics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  async function exportPdf() {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const navy: [number, number, number] = [45, 31, 22];
    const blue: [number, number, number] = [112, 66, 28];
    const gold: [number, number, number] = [214, 169, 94];
    const light: [number, number, number] = [250, 247, 240];
    const total = approvedReport.length;
    let logoData: string | null = null;
    try {
      const response = await fetch('/RTG%20Logo.png');
      const blob = await response.blob();
      logoData = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
    } catch { logoData = null; }
    doc.setFillColor(255, 255, 255); doc.rect(0, 0, 297, 36, 'F');
    doc.setFillColor(...gold); doc.rect(0, 33, 297, 3, 'F');
    if (logoData) doc.addImage(logoData, 'PNG', 16, 7, 25, 22);
    doc.setFontSize(15); doc.text('Rainbow Tourism Group', 42, 17); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('Supplier Details Report · Approved supplier population', 42, 25);
    doc.setTextColor(...navy); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Report snapshot', 16, 50);
    const cards = [['Approved suppliers', String(total)], ['Supply categories', String(reportCategorySummary.length)], ['Countries represented', String(new Set(approvedReport.map((s: any) => s.country).filter(Boolean)).size)], ['Report period', new Date().toLocaleDateString('en-ZW', { month: 'short', year: 'numeric' })]];
    cards.forEach(([label, value], index) => { const x = 16 + index * 66; doc.setFillColor(...light); doc.setDrawColor(...gold); doc.setLineWidth(.35); doc.roundedRect(x, 56, 61, 25, 3, 3, 'FD'); doc.setTextColor(...blue); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(value, x + 5, 68); doc.setTextColor(...navy); doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.text(label, x + 5, 76); });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Summary', 16, 94); doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(`Status: APPROVED (${total})`, 16, 102); doc.text(`Countries represented: ${new Set(approvedReport.map((s: any) => s.country).filter(Boolean)).size}`, 16, 109); doc.text(`Zimbabwe suppliers: ${approvedReport.filter((s: any) => s.country === 'Zimbabwe').length}`, 16, 116); doc.text(`Small-scale farmers: ${approvedReport.filter((s: any) => s.is_small_scale_farmer).length}`, 16, 123);
    doc.setFont('helvetica', 'bold'); doc.text('Top categories', 110, 94); doc.setFont('helvetica', 'normal'); reportCategorySummary.slice(0, 6).forEach(([label, count], index) => doc.text(`${statusLabel(label)}  ${count} (${total ? (count / total * 100).toFixed(1) : '0.0'}%)`, 110, 102 + index * 7));
    autoTable(doc, { startY: 139, head: [['Company', 'Category', 'Location', 'Contact', 'Email', 'Status', 'Registered']], body: approvedReport.map((s: any) => [s.company_name || '', statusLabel(s.business_category), `${s.city || ''}, ${s.country || ''}`, s.contact_person_name || '', s.email || '', 'APPROVED', formatDate(s.created_at)]), theme: 'grid', headStyles: { fillColor: blue, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [243, 248, 252] }, styles: { fontSize: 7, cellPadding: 2.5, textColor: navy }, margin: { left: 16, right: 16 } });
    const pageCount = doc.getNumberOfPages(); for (let page = 1; page <= pageCount; page += 1) { doc.setPage(page); doc.setFontSize(8); doc.setTextColor(100, 116, 132); doc.text(`RTG Procurement · Generated ${new Date().toLocaleDateString('en-ZW')} · Page ${page} of ${pageCount}`, 16, 202); }
    doc.save(`rtg-supplier-report-${new Date().toISOString().slice(0, 10)}.pdf`);
  }
</script>

<AdminShell profile={data.admin}>
  <div class="page">
    <div class="container">
      {#if data.section === 'dashboard'}
        {@const all = data.suppliers || []}
        {@const metrics = data.dashboard || { totalApproved: 0, pendingReview: 0, approvedThisMonth: 0, registrationsThisMonth: 0, trend: [], weeklyTrend: [], categories: [], locations: [], companies: [], expiry: { expired: 0, within30: 0, within60: 0, within90: 0 }, averageReviewDays: null }}
        {@const trendData = trendView === 'weekly' ? (metrics.weeklyTrend || []) : (metrics.trend || [])}
        {@const now = new Date()}
        {@const expiring = (data.documents || []).filter((d: any) => d.expiry_date && new Date(d.expiry_date) <= new Date(now.getTime() + 30*86400000))}
        <div class="page-head"><div><p class="eyebrow">Procurement overview</p><h1>Good day, {data.admin.full_name?.split(' ')[0]}</h1><p class="muted">Here is the current supplier registration picture.</p></div><a class="btn" href="/admin/register-supplier"><Plus size={17}/> Register supplier</a></div>
        <div class="grid-4">
          <article class="card stat"><Building2 size={21}/><strong>{metrics.totalApproved}</strong><span>Approved suppliers</span><small>of {all.length} total records</small></article>
          <article class="card stat"><Clock3 size={21}/><strong>{metrics.pendingReview}</strong><span>Pending review</span><small>Submitted and awaiting first review</small></article>
          <article class="card stat"><CheckCircle2 size={21}/><strong>{metrics.approvedThisMonth}</strong><span>Approved this month</span><small>{metrics.approvedLastMonth > metrics.approvedThisMonth ? 'Down' : 'Up'} versus last month</small></article>
          <article class="card stat"><AlertTriangle size={21}/><strong>{metrics.expiry.expired + metrics.expiry.within30}</strong><span>Urgent document expiry</span><small>{metrics.expiry.expired} expired · {metrics.expiry.within30} within 30 days</small></article>
        </div>
        <div class="dashboard-visuals">
          <section class="card card-pad visual-card trend-card"><div class="split"><div><h2 class="card-title">Application trends</h2><p class="small muted">{trendView === 'weekly' ? 'Eight-week registration and decision activity' : 'Six-month registration and decision activity'}</p></div><div class="trend-toggle" role="group" aria-label="Trend period"><button class:active={trendView === 'weekly'} onclick={() => trendView = 'weekly'}>Weekly</button><button class:active={trendView === 'monthly'} onclick={() => trendView = 'monthly'}>Monthly</button></div></div><div class="trend-chart">{#each trendData as period}<div class="trend-column"><div class="trend-bars"><i class="registration-bar" style={`height:${Math.max(4, period.registrations / Math.max(...trendData.map((item:any) => item.registrations), 1) * 100)}%`}></i><i class="approval-bar" style={`height:${Math.max(4, period.approvals / Math.max(...trendData.map((item:any) => item.approvals), 1) * 100)}%`}></i></div><strong>{period.label}</strong><small>{period.registrations} registrations</small></div>{/each}</div><div class="legend"><span><i class="registration-dot"></i> Registrations</span><span><i class="approval-dot"></i> Approvals</span></div></section>
          <section class="card card-pad visual-card"><h2 class="card-title">Approved suppliers by category</h2><p class="small muted">Top supply categories in the approved base</p><div class="metric-list">{#each metrics.categories as item}<div><div class="split small"><span>{statusLabel(item.label)}</span><strong>{item.count}</strong></div><div class="metric-track"><i style={`width:${item.count / Math.max(...metrics.categories.map((value:any) => value.count), 1) * 100}%`}></i></div></div>{:else}<p class="muted small">No approved category data yet.</p>{/each}</div></section>
          <section class="card card-pad visual-card"><div class="split"><div><h2 class="card-title">{locationView === 'locations' ? 'Supplier locations' : 'Approved countries'}</h2><p class="small muted">Top five {locationView === 'locations' ? 'operating locations' : 'countries in the approved base'}</p></div><div class="mini-toggle"><button class:active={locationView === 'locations'} onclick={() => locationView = 'locations'}>Locations</button><button class:active={locationView === 'countries'} onclick={() => locationView = 'countries'}>Countries</button></div></div><div class="location-list">{#each (locationView === 'locations' ? metrics.locations : metrics.countries) as item}<div class="split"><span>{item.label}</span><strong>{item.count}</strong></div>{:else}<p class="muted small">No data yet.</p>{/each}</div></section>
          <section class="card card-pad visual-card compliance-card"><h2 class="card-title">Compliance watch</h2><p class="small muted">Verified documents belonging to approved suppliers</p><div class="expiry-grid"><div><strong>{metrics.expiry.expired}</strong><span>Expired</span></div><div><strong>{metrics.expiry.within30}</strong><span>30 days</span></div><div><strong>{metrics.expiry.within60}</strong><span>60 days</span></div><div><strong>{metrics.expiry.within90}</strong><span>90 days</span></div></div><div class="review-time"><Clock3 size={18}/><span>Average review time</span><strong>{metrics.averageReviewDays === null ? '—' : `${metrics.averageReviewDays} days`}</strong></div></section>
        </div>
        <div class="grid-2" style="margin-top:18px">
          <section class="card card-pad">
            <div class="split"><div><h2 class="card-title">Application pipeline</h2><p class="small muted">Current records by status</p></div></div>
            <div class="stack" style="margin-top:20px">
              {#each statuses as item}
                {@const count = all.filter((s:any) => s.status === item).length}
                <div><div class="split small"><span>{statusLabel(item)}</span><strong>{count}</strong></div><div class="bar"><i style:width={`${all.length ? count/all.length*100 : 0}%`}></i></div></div>
              {/each}
            </div>
          </section>
          <section class="card">
            <div class="card-pad"><h2 class="card-title">Recent applications</h2><p class="small muted">Newest supplier registrations</p></div>
            <div class="table-wrap"><table><tbody>
              {#each all.slice(0,7) as supplier}
                <tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td><StatusBadge value={supplier.status}/></td><td><a class="btn ghost sm" href={`/admin/supplier/${supplier.id}`}>Review</a></td></tr>
              {/each}
            </tbody></table></div>
          </section>
        </div>
      {:else if ['suppliers','users/vendors'].includes(data.section)}
        <div class="page-head"><div><p class="eyebrow">{data.section === 'users/vendors' ? 'User management' : 'Supplier directory'}</p><h1>{data.section === 'users/vendors' ? 'Vendor accounts' : 'All suppliers'}</h1><p class="muted">{data.section === 'users/vendors' ? 'Search vendor identities and manage portal access.' : 'Search, filter, and open complete supplier records.'}</p></div>{#if data.section !== 'users/vendors'}<a class="btn" href="/admin/register-supplier"><Plus size={17}/> Add supplier</a>{/if}</div>
        {#if data.section === 'suppliers'}<section class="card review-inbox"><div class="review-inbox-heading"><div><p class="eyebrow">Workflow queue</p><h2 class="card-title">Review inbox</h2><p class="small muted">Focus on applications that need procurement action.</p></div><span class="inbox-total">{inboxCounts.ready} ready</span></div><div class="inbox-tabs" role="group" aria-label="Supplier review queues"><button class:active={inboxView === 'READY'} onclick={() => { inboxView = 'READY'; listPage = 1; }}>Ready for review <strong>{inboxCounts.ready}</strong></button><button class:active={inboxView === 'UNDER_REVIEW'} onclick={() => { inboxView = 'UNDER_REVIEW'; listPage = 1; }}>Under review <strong>{inboxCounts.underReview}</strong></button><button class:active={inboxView === 'NEED_MORE_INFO'} onclick={() => { inboxView = 'NEED_MORE_INFO'; listPage = 1; }}>Needs information <strong>{inboxCounts.moreInfo}</strong></button><button class:active={inboxView === 'INCOMPLETE'} onclick={() => { inboxView = 'INCOMPLETE'; listPage = 1; }}>Incomplete <strong>{inboxCounts.incomplete}</strong></button><button class:active={inboxView === 'ALL'} onclick={() => { inboxView = 'ALL'; listPage = 1; }}>All suppliers <strong>{inboxCounts.all}</strong></button></div></section>{/if}
        <div class="card">
          <div class="card-pad grid-2"><div class="field"><label for="search">Search suppliers</label><div class="cluster"><Search size={17}/><input class="control" id="search" bind:value={search} placeholder="Company, email or registration number"/></div></div><div class="field"><label for="status">Application status</label><select id="status" bind:value={status}><option value="">All statuses</option>{#each statuses as item}<option value={item}>{statusLabel(item)}</option>{/each}</select></div></div>
          <div class="table-wrap"><table><thead><tr><th>Supplier</th><th>Category</th><th>Location</th><th>Status</th><th>Registered</th><th>Actions</th></tr></thead><tbody>
            {#each pagedSuppliers as supplier}
              {@const isVendorAccounts = data.section === 'users/vendors'}
              <tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td>{statusLabel(supplier.business_category)}</td><td>{supplier.city || '—'}, {supplier.country || '—'}</td><td><StatusBadge value={supplier.status}/></td><td>{formatDate(supplier.created_at)}</td><td><div class="vendor-action-cell"><a class="btn secondary sm" href={`/admin/supplier/${supplier.id}`}><Eye size={15}/> View</a>{#if isVendorAccounts}<details><summary class="btn ghost sm">Manage account</summary><div class="inline-account-actions"><form method="POST" action="?/updateVendorAccount" use:enhance><input type="hidden" name="auth_user_id" value={supplier.auth_user_id}/><label>Company name<input name="company_name" value={supplier.company_name}/></label><label>Email<input name="email" type="email" value={supplier.email}/></label><label>New password<input name="password" type="password" minlength="12" maxlength="128" placeholder="Optional password"/></label><button class="btn secondary sm" type="submit">Save account</button></form><form method="POST" action="?/sendPasswordReset" use:enhance><input type="hidden" name="email" value={supplier.email}/><button class="btn ghost sm" type="submit">Send reset link</button></form><form method="POST" action="?/deleteAccount" use:enhance onsubmit={() => confirm(`Delete ${supplier.company_name}? This cannot be undone.`)}><input type="hidden" name="auth_user_id" value={supplier.auth_user_id}/><input type="hidden" name="account_type" value="vendor"/><button class="btn ghost sm danger-text" type="submit">Delete account</button></form></div></details>{/if}</div></td></tr>
            {:else}<tr><td colspan="6"><EmptyState title="No matching suppliers"/></td></tr>{/each}
          </tbody></table></div>
          <div class="table-pagination"><span>Showing {suppliers.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, suppliers.length)} of {suppliers.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {supplierPageCount}</span><button class="btn secondary sm" disabled={listPage === supplierPageCount} onclick={() => listPage += 1}>Next</button></div></div>
        </div>
      {:else if data.section === 'register-supplier'}
        <div class="page-head"><div><p class="eyebrow">Administration</p><h1>Register a supplier</h1><p class="muted">Create a supplier profile on behalf of a vendor.</p></div></div>
        <form class="card card-pad stack" method="POST" action="?/registerSupplier" use:enhance>
          {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
          <div class="grid-2">
            <div class="field"><label for="company_name">Company name *</label><input id="company_name" name="company_name" required/></div>
            <div class="field"><label for="business_category">Business category *</label><select id="business_category" name="business_category" required><option value="">Select category</option>{#each businessCategories as [value,label]}<option {value}>{label}</option>{/each}</select></div>
            <div class="field"><label for="registration_number">Registration number *</label><input id="registration_number" name="registration_number" required/></div>
            <div class="field"><label for="tax_id">Tax ID *</label><input id="tax_id" name="tax_id" required/></div>
            <div class="field"><label for="years_in_business">Years in business</label><input id="years_in_business" name="years_in_business" type="number" min="0" value="0"/></div>
            <div class="field"><label for="email">Business email *</label><input id="email" name="email" type="email" required/></div>
            <div class="field"><label for="contact_person_name">Contact person *</label><input id="contact_person_name" name="contact_person_name" required/></div>
            <div class="field"><label for="contact_person_title">Contact title</label><input id="contact_person_title" name="contact_person_title"/></div>
            <div class="field"><label for="phone">Telephone *</label><input id="phone" name="phone" required/></div>
            <div class="field"><label for="street_address">Street address *</label><input id="street_address" name="street_address" required/></div>
            <div class="field"><label for="city">City *</label><input id="city" name="city" required/></div>
            <div class="field"><label for="state_province">Province / state *</label><input id="state_province" name="state_province" required/></div>
            <div class="field"><label for="postal_code">Postal code</label><input id="postal_code" name="postal_code"/></div>
            <div class="field"><label for="country">Country *</label><input id="country" name="country" value="Zimbabwe" required/></div>
          </div>
          <div class="alert info">The supplier will receive an invitation and remain editable until its people, references, and required documents are complete.</div>
          <div><button class="btn"><Plus size={17}/> Create supplier account</button></div>
        </form>
      {:else if data.section === 'expiry'}
        <div class="page-head"><div><p class="eyebrow">Compliance monitoring</p><h1>Document expiry</h1><p class="muted">Renewals and expired documents across the supplier base. Suspended suppliers are shown in the related risk view.</p></div><form method="POST" action="?/runComplianceCheck" use:enhance><button class="btn secondary sm" type="submit">Run compliance check</button></form></div>
        <div class="card card-pad expiry-filter"><div class="field"><label for="expiry_filter">Compliance window</label><select id="expiry_filter" bind:value={expiryFilter}><option value="ALL">All expiry records</option><option value="EXPIRED">Already expired</option><option value="30">Within 30 days</option><option value="60">31–60 days</option><option value="90">61–90 days</option></select></div><div class="compliance-summary"><strong>{filteredExpiryRows.length}</strong><span>matching records</span></div><a class="btn secondary sm" href="/admin/suspended"><ShieldBan size={15}/> View suspended suppliers</a></div>
        <div class="card table-wrap"><table><thead><tr><th>Supplier</th><th>Document</th><th>Expiry date</th><th>State</th><th></th></tr></thead><tbody>
          {#each filteredExpiryRows.slice((listPage - 1) * pageSize, listPage * pageSize) as doc}
            {@const days = Math.ceil((new Date(doc.expiry_date).getTime() - Date.now()) / 86400000)}
            <tr><td><strong>{doc.suppliers?.company_name}</strong><div class="small muted">{doc.suppliers?.email}</div></td><td>{statusLabel(doc.document_type)}</td><td>{formatDate(doc.expiry_date)}<div class="small muted">{days < 0 ? `${Math.abs(days)} days overdue` : `${days} days remaining`}</div></td><td><StatusBadge value={days < 0 ? 'EXPIRED' : days <= 30 ? 'EXPIRING' : 'ACTIVE'}/></td><td><a class="btn secondary sm" href={`/admin/supplier/${doc.supplier_id}`}>Open</a></td></tr>
          {:else}<tr><td colspan="5"><EmptyState title="No expiry records"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {filteredExpiryRows.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, filteredExpiryRows.length)} of {filteredExpiryRows.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(filteredExpiryRows.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(filteredExpiryRows.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'suspended'}
        <div class="page-head"><div><p class="eyebrow">Supplier risk</p><h1>Suspended suppliers</h1><p class="muted">Suppliers paused manually or by compliance controls.</p></div></div>
        <div class="grid-3">
          {#each data.suppliers.slice((listPage - 1) * pageSize, listPage * pageSize) as supplier}
            <article class="card card-pad stack"><div class="split"><ShieldBan color="var(--danger)"/><StatusBadge value={supplier.status}/></div><div><h3>{supplier.company_name}</h3><p class="small muted">{supplier.email}</p></div><div class="alert error">{supplier.suspension_reason || 'No reason recorded.'}</div><div class="cluster"><a class="btn secondary" href={`/admin/supplier/${supplier.id}`}>Review suspension</a><form method="POST" action="?/reactivateSupplier" use:enhance><input type="hidden" name="supplier_id" value={supplier.id}/><button class="btn success" type="submit" disabled={busy === supplier.id}>Reactivate</button></form></div></article>
          {:else}<div class="card" style="grid-column:1/-1"><EmptyState title="No suspended suppliers" message="All suppliers are currently clear of suspension."/></div>{/each}
        </div><div class="table-pagination"><span>Showing {data.suppliers.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, data.suppliers.length)} of {data.suppliers.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(data.suppliers.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(data.suppliers.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'profile-changes'}
        <div class="page-head"><div><p class="eyebrow">Controlled updates</p><h1>Profile change requests</h1><p class="muted">Review supplier-requested changes before they affect approved records.</p></div></div>
        <div class="card table-wrap"><table><thead><tr><th>Supplier</th><th>Requested changes</th><th>Submitted</th><th>Status</th><th>Decision</th></tr></thead><tbody>
          {#each changeRows.slice((listPage - 1) * pageSize, listPage * pageSize) as change}
            <tr><td><strong>{change.suppliers?.company_name}</strong><div class="small muted">{change.suppliers?.email}</div></td><td><code>{Object.keys(change.requested_changes || {}).join(', ') || 'Profile update'}</code></td><td>{formatDateTime(change.created_at)}</td><td><StatusBadge value={change.status}/></td><td><div class="cluster">{#if change.status === 'PENDING' && ['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(data.admin.role)}<button class="btn success sm" disabled={busy === change.id} onclick={() => reviewProfileChange(change.id,'APPROVED')}>Approve</button><button class="btn danger sm" disabled={busy === change.id} onclick={() => reviewProfileChange(change.id,'REJECTED')}>Reject</button>{/if}</div></td></tr>
          {:else}<tr><td colspan="5"><EmptyState title="No profile change requests"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {changeRows.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, changeRows.length)} of {changeRows.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(changeRows.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(changeRows.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'messages'}
        <div class="page-head"><div><p class="eyebrow">Supplier communication</p><h1>Messages</h1><p class="muted">Keep procurement conversations attached to supplier records.</p></div></div>
        <div class="message-grid">
          <aside class="card thread-list">
            {#each threadRows.slice((listPage - 1) * pageSize, listPage * pageSize) as thread}<button class:active={selectedThread?.id === thread.id} onclick={() => selectedThread = thread}><strong>{thread.suppliers?.company_name || thread.subject}</strong><span>{thread.subject || thread.category}</span><small>{formatDateTime(thread.updated_at)}</small></button>{:else}<EmptyState title="No messages"/>{/each}
          </aside>
          <section class="card card-pad">
            {#if selectedThread}
              <div class="split"><div><h2>{selectedThread.subject || 'Supplier conversation'}</h2><p class="small muted">{selectedThread.suppliers?.company_name}</p></div><StatusBadge value={selectedThread.is_archived ? 'ARCHIVED' : 'ACTIVE'}/></div>
              <div class="conversation">
                {#each selectedThread.messages || [] as message}<article class:mine={message.sender_type === 'admin'}><p>{message.message_text}</p><small>{message.sender_type} · {formatDateTime(message.created_at)}</small></article>{/each}
              </div>
              <div class="cluster"><textarea class="control" bind:value={messageText} placeholder="Write a reply…" style="min-height:70px"></textarea><button class="btn" onclick={sendMessage} disabled={busy === 'message'}><Send size={17}/> Send</button></div>
            {:else}<EmptyState title="Choose a conversation" message="Select a supplier thread to read and reply."/>{/if}
          </section>
        </div>
      {:else if data.section === 'audit'}
        <div class="page-head"><div><p class="eyebrow">Governance</p><h1>Audit trail</h1><p class="muted">A chronological record of procurement and supplier activity.</p></div></div>
        <div class="card table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Resource</th><th>Detail</th></tr></thead><tbody>
          {#each auditRows.slice((listPage - 1) * pageSize, listPage * pageSize) as log}
            <tr>
              <td>{formatDateTime(log.created_at)}</td>
              <td>{log.user_email || log.admin_email || 'System'}</td>
              <td><StatusBadge value={log.action}/></td>
              <td>{statusLabel(log.resource_type || log.target_type)}<div class="small muted">{log.resource_name || log.resource_id || log.target_id}</div></td>
              <td>{log.action_description || log.description || (log.metadata ? JSON.stringify(log.metadata) : log.details ? JSON.stringify(log.details) : statusLabel(log.action))}</td>
            </tr>
          {:else}<tr><td colspan="5"><EmptyState title="No audit activity"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {auditRows.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, auditRows.length)} of {auditRows.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(auditRows.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(auditRows.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else if data.section === 'users/admin'}
        <div class="page-head"><div><p class="eyebrow">Access control</p><h1>Internal users</h1><p class="muted">Manage procurement roles and account access.</p></div></div>
        <div class="grid-3">
          <form class="card card-pad stack" method="POST" action="?/createAdmin" use:enhance style="align-self:start">
            <h2 class="card-title">Create internal user</h2>
            {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
            <div class="field"><label for="full_name">Full name</label><input id="full_name" name="full_name" required/></div>
            <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" required/></div>
            <div class="field"><label for="role">Role</label><select id="role" name="role"><option>PROCUREMENT_OFFICER</option><option>PROCUREMENT_MANAGER</option><option>SYSTEM_ADMIN</option></select></div>
            <div class="field"><label for="password">Temporary password</label><div class="password-wrap"><input id="password" name="password" type={showAdminCreatePassword ? 'text' : 'password'} minlength="12" maxlength="128" autocomplete="new-password" required/><button class="password-toggle" type="button" aria-label={showAdminCreatePassword ? 'Hide password' : 'Show password'} onclick={() => showAdminCreatePassword = !showAdminCreatePassword}>{#if showAdminCreatePassword}<EyeOff size={17}/>{:else}<Eye size={17}/>{/if}</button></div><small>At least 12 characters with uppercase, lowercase, number, and special characters.</small></div>
            <button class="btn"><Plus size={17}/> Create user</button>
          </form>
          <div class="card table-wrap" style="grid-column:span 2"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead><tbody>
            {#each adminRows.slice((listPage - 1) * pageSize, listPage * pageSize) as user}<tr><td><strong>{user.full_name}</strong><div class="small muted">{user.email}</div></td><td>{statusLabel(user.role)}</td><td><StatusBadge value={user.is_active ? 'ACTIVE' : 'SUSPENDED'}/></td><td>{formatDateTime(user.last_login)}</td><td><details><summary class="btn ghost sm">Manage</summary><div class="account-actions"><form method="POST" action="?/updateAdminAccount" use:enhance><input type="hidden" name="auth_user_id" value={user.auth_user_id}/><input name="full_name" value={user.full_name} required/><input name="email" type="email" value={user.email} required/><select name="role"><option selected={user.role === 'PROCUREMENT_OFFICER'}>PROCUREMENT_OFFICER</option><option selected={user.role === 'PROCUREMENT_MANAGER'}>PROCUREMENT_MANAGER</option><option selected={user.role === 'SYSTEM_ADMIN'}>SYSTEM_ADMIN</option></select><select name="is_active"><option value="true" selected={user.is_active}>Active</option><option value="false" selected={!user.is_active}>Suspended</option></select><button class="btn secondary sm" type="submit">Save</button></form><form method="POST" action="?/sendPasswordReset" use:enhance><input type="hidden" name="email" value={user.email}/><button class="btn ghost sm" type="submit">Send reset link</button></form><form method="POST" action="?/deleteAccount" use:enhance onsubmit={() => confirm(`Delete ${user.full_name}? This cannot be undone.`)}><input type="hidden" name="auth_user_id" value={user.auth_user_id}/><input type="hidden" name="account_type" value="admin"/><button class="btn ghost sm danger-text" type="submit">Delete</button></form></div></details></td></tr>{/each}
          </tbody></table></div>
        </div>
      {:else if data.section === 'reports'}
        <div class="page-head"><div><p class="eyebrow">Reporting</p><h1>Supplier reports</h1><p class="muted">Filter the approved supplier directory and preview the exact report before downloading.</p></div><div class="cluster"><button class="btn secondary" onclick={() => reportPreviewOpen = true}><Eye size={17}/> Preview report</button><button class="btn secondary" onclick={exportSuppliers}><Download size={17}/> CSV</button><button class="btn" onclick={exportPdf}><FileText size={17}/> PDF</button></div></div>
        <div class="card card-pad report-filters"><div class="field"><label for="report_search">Search approved suppliers</label><input id="report_search" bind:value={reportSearch} placeholder="Company or email"/></div><div class="field"><label for="report_country">Country</label><select id="report_country" bind:value={reportCountry}><option value="">All countries</option>{#each countries as country}<option value={country}>{country}</option>{/each}</select></div><div class="field"><label for="report_category">Category</label><select id="report_category" bind:value={reportCategory}><option value="">All categories</option>{#each businessCategories as [value,label]}<option value={value}>{label}</option>{/each}</select></div><div class="field"><label for="report_size">Business size</label><select id="report_size" bind:value={reportSize}><option value="">All sizes</option><option value="SMALL">Small</option><option value="MEDIUM">Medium</option><option value="LARGE">Large</option></select></div></div>
        <div class="grid-4">
          <article class="card stat"><Users/><strong>{approvedReport.length}</strong><span>Filtered approved suppliers</span><small>Included in export</small></article>
          <article class="card stat"><Building2/><strong>{new Set(approvedReport.map((s:any)=>s.country)).size}</strong><span>Countries</span></article>
          <article class="card stat"><Leaf/><strong>{approvedReport.filter((s:any)=>s.esg_women_owned).length}</strong><span>Women-owned</span></article>
          <article class="card stat"><Clock3/><strong>{approvedReport.filter((s:any)=>s.esg_youth_owned).length}</strong><span>Youth-owned</span></article>
        </div>
        <div class="report-summary grid-2"><section class="card card-pad"><h2 class="card-title">Report summary</h2><p class="small muted">Snapshot of the approved supplier population matching the selected filters.</p><div class="summary-list"><div class="split"><span>Status</span><strong>APPROVED · {approvedReport.length}</strong></div><div class="split"><span>Countries represented</span><strong>{new Set(approvedReport.map((s:any) => s.country).filter(Boolean)).size}</strong></div><div class="split"><span>Local suppliers</span><strong>{approvedReport.filter((s:any) => s.country === 'Zimbabwe').length}</strong></div><div class="split"><span>Small-scale farmers</span><strong>{approvedReport.filter((s:any) => s.is_small_scale_farmer).length}</strong></div></div></section><section class="card card-pad category-summary"><div class="split"><div><h2 class="card-title">Category distribution</h2><p class="small muted">Top five categories per page</p></div><span class="small muted">{reportCategorySummary.length} total</span></div><div class="summary-list">{#each pagedReportCategories as [label,count]}<div class="split"><span>{statusLabel(label)}</span><strong>{count} · {approvedReport.length ? (count / approvedReport.length * 100).toFixed(1) : '0.0'}%</strong></div>{:else}<p class="small muted">No category data.</p>{/each}</div><div class="category-pagination"><button class="btn secondary sm" disabled={reportCategoryPage === 1} onclick={() => reportCategoryPage -= 1}>Previous</button><span>Page {reportCategoryPage} of {reportCategoryPageCount}</span><button class="btn secondary sm" disabled={reportCategoryPage === reportCategoryPageCount} onclick={() => reportCategoryPage += 1}>Next</button></div></section></div>
        <section class="card card-pad report-size-summary"><h2 class="card-title">Business-size distribution</h2><div class="summary-chips">{#each reportSizeSummary as [label,count]}<span><strong>{count}</strong>{statusLabel(label)}</span>{/each}</div></section>
        <div class="card table-wrap" style="margin-top:18px"><table><thead><tr><th>Supplier</th><th>Category</th><th>Country</th><th>Business size</th><th>Approved</th></tr></thead><tbody>{#each approvedReport.slice((listPage - 1) * pageSize, listPage * pageSize) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td>{statusLabel(supplier.business_category)}</td><td>{supplier.country || '—'}</td><td>{supplier.business_size || '—'}</td><td>{formatDate(supplier.reviewed_at)}</td></tr>{:else}<tr><td colspan="5"><EmptyState title="No approved suppliers match these filters"/></td></tr>{/each}</tbody></table></div>
        {#if reportPreviewOpen}<div class="modal-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) reportPreviewOpen = false; }}><section class="card report-preview" role="dialog" aria-modal="true" aria-labelledby="report-preview-title"><div class="split"><div><p class="eyebrow">Download review</p><h2 id="report-preview-title">Supplier report preview</h2><p class="small muted">This preview uses the current filters and is the exact supplier population sent to CSV or PDF.</p></div><button class="btn ghost sm" aria-label="Close preview" onclick={() => reportPreviewOpen = false}>Close</button></div><div class="preview-meta"><span><strong>{approvedReport.length}</strong> approved suppliers</span><span><strong>{new Set(approvedReport.map((s:any) => s.country).filter(Boolean)).size}</strong> countries</span><span><strong>{reportCategorySummary.length}</strong> categories</span><span>Status: <strong>APPROVED</strong></span></div><div class="preview-filters"><span>Search: {reportSearch || 'All'}</span><span>Country: {reportCountry || 'All'}</span><span>Category: {reportCategory ? statusLabel(reportCategory) : 'All'}</span><span>Business size: {reportSize || 'All'}</span></div><div class="table-wrap preview-table"><table><thead><tr><th>Company</th><th>Category</th><th>Country</th><th>Business size</th><th>Approved</th></tr></thead><tbody>{#each approvedReport.slice(0, 10) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{supplier.email}</div></td><td>{statusLabel(supplier.business_category)}</td><td>{supplier.country || '—'}</td><td>{supplier.business_size || '—'}</td><td>{formatDate(supplier.reviewed_at)}</td></tr>{:else}<tr><td colspan="5"><EmptyState title="No suppliers match the selected filters"/></td></tr>{/each}</tbody></table></div>{#if approvedReport.length > 10}<p class="small muted">Showing the first 10 rows. The download will include all {approvedReport.length} matching suppliers.</p>{/if}<div class="preview-actions"><button class="btn secondary" onclick={exportSuppliers}><Download size={16}/> Download CSV</button><button class="btn" onclick={exportPdf}><FileText size={16}/> Download PDF</button></div></section></div>{/if}
      {:else if data.section === 'price-tracking'}
        <div class="page-head"><div><p class="eyebrow">Procurement module</p><h1>Price tracking</h1><p class="muted">Capture and compare supplier prices, contract rates, and market movements from one workspace.</p></div><span class="badge submitted">Coming next</span></div>
        <section class="card card-pad module-placeholder"><div class="module-placeholder-icon"><Tags size={25}/></div><h2>Price intelligence workspace</h2><p class="muted">This module is ready in the navigation. We can add product baskets, supplier quotations, effective dates, currency normalization, and price-change alerts next.</p><div class="grid-3"><div><strong>Supplier quotations</strong><small>Capture submitted prices and validity periods.</small></div><div><strong>Price history</strong><small>Compare changes across products and suppliers.</small></div><div><strong>Alerts</strong><small>Flag unusual increases before purchase decisions.</small></div></div></section>
      {:else if data.section === 'sustainability'}
        {@const approved = sustainabilityRows}
        <div class="page-head"><div><p class="eyebrow">ESG supplier insights</p><h1>Sustainability</h1><p class="muted">Evidence coverage, category certifications, ownership inclusion, and approved-supplier sustainability targets.</p></div><button class="btn secondary" onclick={exportSustainability}><Download size={17}/> Export metrics</button></div>
        <div class="card card-pad sustainability-filters"><div class="field"><label for="sustainability_search">Search</label><input id="sustainability_search" bind:value={sustainabilitySearch} placeholder="Company or country"/></div><div class="field"><label for="sustainability_size">Business size</label><select id="sustainability_size" bind:value={sustainabilitySize}><option value="">All sizes</option><option value="SMALL">Small</option><option value="MEDIUM">Medium</option><option value="LARGE">Large</option></select></div><div class="field"><label for="sustainability_ownership">Inclusion view</label><select id="sustainability_ownership" bind:value={sustainabilityOwnership}><option value="">All approved suppliers</option><option value="WOMEN">Women-owned</option><option value="YOUTH">Youth-owned</option><option value="FARMER">Small-scale farmers</option></select></div><div class="field"><label for="sustainability_certification">Certification evidence</label><select id="sustainability_certification" bind:value={sustainabilityCertification}><option value="">All certifications</option>{#each sustainabilityData.certificationEvidence || [] as certification}<option value={certification.document_type}>{certification.label} · {statusLabel(certification.category)}</option>{/each}</select></div></div>
        <div class="grid-4">
          <article class="card stat"><Leaf/><strong>{sustainabilityData.total}</strong><span>Approved base</span><small>{sustainabilityData.farmers} small-scale farmers</small></article>
          <article class="card stat"><Users/><strong>{sustainabilityData.womenOwned}</strong><span>Women-owned</span><small>{sustainabilityData.femaleDirectors} female directors</small></article>
          <article class="card stat"><Users/><strong>{sustainabilityData.youthOwned}</strong><span>Youth-owned</span><small>{sustainabilityData.youthDirectors} directors under 35</small></article>
          <article class="card stat"><Building2/><strong>{sustainabilityData.local}</strong><span>Local suppliers</span><small>{sustainabilityData.directors} directors recorded</small></article>
        </div>
        <div class="grid-4 sustainability-metrics">
          <article class="card stat"><CheckCircle2/><strong>{sustainabilityData.evidenceSuppliers || 0}</strong><span>Suppliers with evidence</span><small>Approved suppliers with sustainability or quality documents</small></article>
          <article class="card stat"><FileText/><strong>{sustainabilityData.evidenceDocuments || 0}</strong><span>Evidence submitted</span><small>{sustainabilityData.verifiedEvidenceDocuments || 0} verified documents</small></article>
          <article class="card stat"><Leaf/><strong>{sustainabilityData.categoryEvidence?.filter((row: any) => row.coverage >= 80).length || 0}</strong><span>Strong category coverage</span><small>Categories at or above 80% verified coverage</small></article>
          <article class="card stat"><AlertTriangle/><strong>{sustainabilityData.categoryEvidence?.reduce((sum: number, row: any) => sum + row.missing, 0) || 0}</strong><span>Evidence gaps</span><small>Approved suppliers without applicable evidence</small></article>
        </div>
        <div class="grid-2 sustainability-evidence-grid">
          <section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Category evidence coverage</h2><p class="small muted">Verified sustainability and quality evidence across approved suppliers.</p></div></div><div class="table-wrap"><table><thead><tr><th>Category</th><th>Suppliers</th><th>Verified</th><th>Coverage</th></tr></thead><tbody>{#each pagedSustainabilityCategories as row}<tr><td><strong>{statusLabel(row.category)}</strong><div class="small muted">{row.label}</div></td><td>{row.total}</td><td>{row.verified}</td><td><strong>{row.coverage}%</strong><div class="progress"><span style={`width:${Math.min(100, row.coverage)}%`}></span></div></td></tr>{:else}<tr><td colspan="4"><EmptyState title="No category evidence data yet"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {sustainabilityCategoryRows.length ? (sustainabilityCategoryPage - 1) * sustainabilityCategoryPageSize + 1 : 0}–{Math.min(sustainabilityCategoryPage * sustainabilityCategoryPageSize, sustainabilityCategoryRows.length)} of {sustainabilityCategoryRows.length}</span><div><button class="btn secondary sm" disabled={sustainabilityCategoryPage === 1} onclick={() => sustainabilityCategoryPage -= 1}>Previous</button><span>Page {sustainabilityCategoryPage} of {sustainabilityCategoryPageCount}</span><button class="btn secondary sm" disabled={sustainabilityCategoryPage >= sustainabilityCategoryPageCount} onclick={() => sustainabilityCategoryPage += 1}>Next</button></div></div></section>
          <section class="card card-pad"><div class="section-heading"><div><h2 class="card-title">Certification coverage</h2><p class="small muted">Category-specific evidence from the supplier evaluation criteria.</p></div></div><div class="table-wrap"><table><thead><tr><th>Certification</th><th>Category</th><th>Submitted</th><th>Verified</th></tr></thead><tbody>{#each pagedSustainabilityCertifications as row}<tr><td><strong>{row.label}</strong><div class="small muted">{row.requirement_level === 'FUTURE_SUSTAINABILITY' ? 'Voluntary sustainability' : row.is_mandatory ? 'Mandatory' : 'Preferred'}</div></td><td>{statusLabel(row.category)}</td><td>{row.submitted}/{row.total}</td><td><strong>{row.verified}</strong> <span class="small muted">({row.coverage}%)</span></td></tr>{:else}<tr><td colspan="4"><EmptyState title="No category certifications configured"/></td></tr>{/each}</tbody></table></div><div class="table-pagination compact"><span>Showing {sustainabilityCertificationRows.length ? (sustainabilityCertificationPage - 1) * sustainabilityCertificationPageSize + 1 : 0}–{Math.min(sustainabilityCertificationPage * sustainabilityCertificationPageSize, sustainabilityCertificationRows.length)} of {sustainabilityCertificationRows.length}</span><div><button class="btn secondary sm" disabled={sustainabilityCertificationPage === 1} onclick={() => sustainabilityCertificationPage -= 1}>Previous</button><span>Page {sustainabilityCertificationPage} of {sustainabilityCertificationPageCount}</span><button class="btn secondary sm" disabled={sustainabilityCertificationPage >= sustainabilityCertificationPageCount} onclick={() => sustainabilityCertificationPage += 1}>Next</button></div></div></section>
        </div>
        {#if sustainabilityCertification}<section class="card card-pad sustainability-detail"><div class="section-heading"><div><h2 class="card-title">Supplier evidence register</h2><p class="small muted">Approved suppliers that submitted the selected certification.</p></div></div><div class="table-wrap"><table><thead><tr><th>Supplier</th><th>Country</th><th>Evidence</th><th>Verification</th></tr></thead><tbody>{#each (sustainabilityData.suppliers || []).filter((supplier: any) => supplier.documents?.some((document: any) => document.document_type === sustainabilityCertification)) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{statusLabel(supplier.business_category)}</div></td><td>{supplier.country || '—'}</td><td>{supplier.documents.filter((document: any) => document.document_type === sustainabilityCertification).map((document: any) => document.file_name || document.document_type).join(', ')}</td><td>{supplier.documents.some((document: any) => document.document_type === sustainabilityCertification && document.verification_status === 'VERIFIED') ? 'Verified' : 'Pending review'}</td></tr>{:else}<tr><td colspan="4"><EmptyState title="No approved suppliers have submitted this certification"/></td></tr>{/each}</tbody></table></div></section>{/if}
        <div class="card table-wrap" style="margin-top:18px"><table><thead><tr><th>Supplier</th><th>Business size</th><th>Women owned</th><th>Youth owned</th><th>Local</th></tr></thead><tbody>
          {#each approved.slice((listPage - 1) * pageSize, listPage * pageSize) as supplier}<tr><td><strong>{supplier.company_name}</strong><div class="small muted">{statusLabel(supplier.business_category)} · {supplier.country || '—'}</div></td><td>{supplier.business_size || 'Not classified'}<div class="small muted">{supplier.employee_count ?? '—'} employees</div></td><td>{supplier.women_owned ? 'Yes' : 'No'}<div class="small muted">{supplier.female_directors}/{supplier.director_count} directors</div></td><td>{supplier.youth_owned ? 'Yes' : 'No'}<div class="small muted">{supplier.youth_directors}/{supplier.director_count} directors</div></td><td>{supplier.country === 'Zimbabwe' ? 'Yes' : 'No'}</td></tr>{:else}<tr><td colspan="5"><EmptyState title="No approved suppliers"/></td></tr>{/each}
        </tbody></table></div><div class="table-pagination"><span>Showing {approved.length ? (listPage - 1) * pageSize + 1 : 0}–{Math.min(listPage * pageSize, approved.length)} of {approved.length}</span><div><button class="btn secondary sm" disabled={listPage === 1} onclick={() => listPage -= 1}>Previous</button><span>Page {listPage} of {Math.max(1, Math.ceil(approved.length / pageSize))}</span><button class="btn secondary sm" disabled={listPage >= Math.max(1, Math.ceil(approved.length / pageSize))} onclick={() => listPage += 1}>Next</button></div></div>
      {:else}
        <div class="page-head"><h1>{title}</h1></div>
      {/if}
    </div>
  </div>
</AdminShell>

<style>
  .bar{height:7px;background:#edf1f4;border-radius:99px;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:var(--blue-2);border-radius:inherit}
  .dashboard-visuals{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:18px}.visual-card{min-height:285px}.trend-card{grid-column:span 2}.trend-chart{height:170px;display:flex;align-items:end;gap:clamp(9px,2.5vw,24px);padding:22px 5px 0;border-bottom:1px solid var(--line)}.trend-column{flex:1;min-width:0;display:grid;gap:5px;text-align:center}.trend-column strong{font-size:.75rem}.trend-column small{font-size:.68rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.trend-bars{height:125px;display:flex;align-items:end;justify-content:center;gap:4px}.trend-bars i{display:block;width:13px;min-height:4px;border-radius:4px 4px 0 0}.registration-bar{background:var(--gold)}.approval-bar{background:var(--blue)}.legend{display:flex;gap:16px;margin-top:12px;color:var(--muted);font-size:.75rem}.legend span{display:inline-flex;align-items:center;gap:6px}.legend i{width:9px;height:9px;border-radius:50%;display:inline-block}.registration-dot{background:var(--gold)}.approval-dot{background:var(--blue)}.metric-list,.location-list{display:grid;gap:14px;margin-top:24px}.metric-track{height:8px;background:#eee9e1;border-radius:99px;overflow:hidden;margin-top:6px}.metric-track i{display:block;height:100%;background:var(--blue-2);border-radius:inherit}.location-list div{padding:9px 0;border-bottom:1px solid var(--line)}.location-list div:last-child{border-bottom:0}.expiry-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:23px}.expiry-grid div{display:grid;gap:3px;padding:12px 8px;border-radius:9px;background:#f7f2e9;text-align:center}.expiry-grid strong{font:800 1.45rem 'Manrope';color:var(--navy)}.expiry-grid span{font-size:.68rem;color:var(--muted)}.review-time{display:flex;align-items:center;gap:8px;margin-top:20px;padding-top:15px;border-top:1px solid var(--line);color:var(--muted);font-size:.82rem}.review-time strong{margin-left:auto;color:var(--navy)}
  .module-placeholder{display:grid;gap:14px;max-width:900px}.module-placeholder-icon{width:52px;height:52px;display:grid;place-items:center;border-radius:14px;background:#fff3d8;color:#9a6510}.module-placeholder .grid-3{margin-top:8px}.module-placeholder .grid-3>div{display:grid;gap:5px;padding:14px;border:1px solid var(--line);border-radius:10px;background:#fbfcfd}.module-placeholder small{color:var(--muted);line-height:1.45}
  .trend-toggle{display:inline-flex;gap:3px;padding:3px;border:1px solid var(--line);border-radius:9px;background:#f8f5ef}.trend-toggle button{border:0;border-radius:6px;padding:7px 12px;background:transparent;color:var(--muted);cursor:pointer;font-size:.76rem;font-weight:800}.trend-toggle button.active{background:var(--blue);color:#fff}
  .mini-toggle{display:inline-flex;gap:3px}.mini-toggle button{border:1px solid var(--line);padding:6px 8px;background:#fff;color:var(--muted);font-size:.68rem;cursor:pointer}.mini-toggle button:first-child{border-radius:7px 0 0 7px}.mini-toggle button:last-child{border-radius:0 7px 7px 0}.mini-toggle button.active{background:var(--blue);border-color:var(--blue);color:#fff}.compliance-card{grid-column:span 2}
  .table-pagination{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 16px;border-top:1px solid var(--line);color:var(--muted);font-size:.78rem}.table-pagination>div{display:flex;align-items:center;gap:10px}.table-pagination .btn{white-space:nowrap}
  .expiry-filter{display:flex;align-items:end;gap:18px;margin-bottom:18px}.expiry-filter .field{min-width:240px}.compliance-summary{display:grid;gap:2px;margin-right:auto}.compliance-summary strong{font:800 1.45rem 'Manrope';color:var(--navy)}.compliance-summary span{font-size:.75rem;color:var(--muted)}
  .message-grid{display:grid;grid-template-columns:330px 1fr;gap:18px}.thread-list{max-height:680px;overflow:auto}.thread-list button{width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);padding:15px;background:white;display:grid;gap:4px;cursor:pointer}.thread-list button.active{background:#edf8fc}.thread-list span,.thread-list small{color:var(--muted);font-size:.78rem}.conversation{height:450px;overflow:auto;padding:20px 0;display:flex;flex-direction:column;gap:10px}.conversation article{background:#eef2f5;padding:10px 13px;border-radius:10px;max-width:75%;align-self:flex-start}.conversation article.mine{align-self:flex-end;background:#dff3fb}.conversation p{margin:0}.conversation small{color:var(--muted)}
  .danger-text{color:var(--danger)!important}
  .vendor-action-cell{display:flex;align-items:center;gap:7px;position:relative}.vendor-action-cell details{position:relative}.vendor-action-cell summary{list-style:none}.vendor-action-cell summary::-webkit-details-marker{display:none}.vendor-action-cell details summary{font-size:0;background:var(--blue);color:#fff;border-color:var(--blue)}.vendor-action-cell details summary::after{content:'Manage';font-size:.85rem}.vendor-action-cell:has(details)>a{display:none}.inline-account-actions{position:absolute;right:0;top:42px;z-index:30;width:290px;display:grid;gap:8px;padding:14px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow)}.inline-account-actions form{display:grid;gap:7px}.inline-account-actions label{display:grid;gap:4px;font-size:.72rem;font-weight:700;color:var(--muted)}.inline-account-actions input{width:100%;padding:8px;border:1px solid var(--line);border-radius:7px}.inline-account-actions form+form{padding-top:8px;border-top:1px solid var(--line)}
  .password-wrap{position:relative}.password-wrap input{width:100%;padding-right:44px}.password-toggle{position:absolute;right:7px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:7px;background:transparent;color:#687386;cursor:pointer}.password-toggle:hover{background:#edf3f7;color:var(--blue)}
  .sustainability-metrics{margin-top:18px}.sustainability-evidence-grid{margin-top:18px;gap:18px}.section-heading{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px}.progress{height:6px;min-width:74px;margin-top:5px;border-radius:99px;background:#edf0f2;overflow:hidden}.progress span{display:block;height:100%;border-radius:inherit;background:var(--blue-2)}
  .review-inbox{margin:18px 0;padding:18px 20px}.review-inbox-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.review-inbox-heading h2{margin:2px 0 3px}.inbox-total{padding:7px 11px;border-radius:99px;background:#f7f2e9;color:var(--blue);font-size:.76rem;font-weight:800;white-space:nowrap}.inbox-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.inbox-tabs button{border:1px solid var(--line);background:#fff;color:var(--muted);border-radius:9px;padding:10px 13px;cursor:pointer;font:600 .78rem 'DM Sans',sans-serif}.inbox-tabs button strong{margin-left:5px;color:var(--navy)}.inbox-tabs button.active{background:var(--blue);border-color:var(--blue);color:#fff}.inbox-tabs button.active strong{color:#fff}
  .report-filters{margin-bottom:18px}.report-filters + .grid-4{margin-top:18px}.report-summary{margin-top:18px;gap:18px}.summary-list{display:grid;gap:11px;margin-top:14px}.summary-list>div{padding:8px 0;border-bottom:1px solid var(--line)}.summary-list>div:last-child{border-bottom:0}.report-size-summary{margin-top:18px}.summary-chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.summary-chips span{display:grid;gap:3px;min-width:110px;padding:12px;border-radius:10px;background:#f4f8fb;color:var(--muted);font-size:.75rem}.summary-chips strong{font-size:1.25rem;color:var(--navy)}.sustainability-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:18px 0}.sustainability-filters + .grid-4{margin-top:18px}
  .category-summary{min-width:0}.category-pagination{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:.75rem;color:var(--muted)}
  .modal-backdrop{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:24px;background:rgba(7,35,65,.46)}.report-preview{width:min(980px,100%);max-height:min(820px,calc(100vh - 48px));overflow:auto;padding:24px}.report-preview h2{margin:3px 0 4px}.preview-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:20px 0 12px}.preview-meta span{padding:12px;border:1px solid var(--line);border-radius:9px;background:#f7fafc;color:var(--muted);font-size:.78rem}.preview-meta strong{display:block;color:var(--navy);font-size:1.15rem}.preview-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.preview-filters span{padding:6px 9px;border-radius:99px;background:#edf5fa;color:var(--muted);font-size:.74rem}.preview-table{max-height:370px;overflow:auto}.preview-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}
  @media(max-width:800px){.message-grid{grid-template-columns:1fr}.conversation{height:350px}.dashboard-visuals{grid-template-columns:1fr}.trend-card,.compliance-card{grid-column:auto}.expiry-grid{grid-template-columns:repeat(2,1fr)}.preview-meta{grid-template-columns:repeat(2,1fr)}.report-preview{padding:18px}.preview-actions{flex-wrap:wrap}}
</style>
