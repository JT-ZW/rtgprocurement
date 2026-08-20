<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { getSupabase } from '$lib/supabase';
  import {
    LayoutDashboard, Building2, Users, UserCog, RefreshCw, MessageSquare,
    FileBarChart, Leaf, ScrollText, CalendarClock, ShieldBan, Menu, LogOut,
    ChevronDown, ChevronRight, Tags, ClipboardList
  } from '@lucide/svelte';
  import NotificationMenu from './NotificationMenu.svelte';

  let { children, profile }: { children: any; profile?: Record<string, any> | null } = $props();
  let menuOpen = $state(false);
  const supplierLinks = [
    ['/admin/dashboard', 'Overview', LayoutDashboard],
    ['/admin/suppliers', 'All suppliers', Building2],
    ['/admin/profile-changes', 'Profile changes', RefreshCw],
    ['/admin/messages', 'Messages', MessageSquare],
    ['/admin/reports', 'Reports', FileBarChart],
    ['/admin/sustainability', 'Sustainability', Leaf],
    ['/admin/audit', 'Audit trail', ScrollText],
    ['/admin/expiry', 'Document expiry', CalendarClock],
    ['/admin/suspended', 'Suspended', ShieldBan]
  ] as const;
  const procurementLinks = [
    ['/admin/price-tracking', 'Overview', Tags],
    ['/admin/price-tracking/catalogue', 'Item catalogue', Tags],
    ['/admin/price-tracking/enter-price', 'Enter price', Tags],
    ['/admin/price-tracking/upload', 'Upload quotation', Tags],
    ['/admin/price-tracking/matrix', 'Comparison matrix', Tags],
    ['/admin/price-tracking/history', 'Item history', Tags],
    ['/admin/price-tracking/review', 'Review queue', Tags]
  ] as const;
  let supplierOpen = $state(true);
  let procurementOpen = $state(true);
  let usersOpen = $state(true);
  let toast = $state<{ message: string; success: boolean } | null>(null);
  let lastToastMessage = '';
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    const message = (page as any).form?.message as string | undefined;
    if (!message || message === lastToastMessage) return;
    lastToastMessage = message;
    toast = { message, success: Boolean((page as any).form?.success) };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast = null; }, 5000);
  });

  async function logout() {
    await getSupabase().auth.signOut();
    await goto('/admin/login');
  }
</script>

<svelte:head><meta name="robots" content="noindex, nofollow, noarchive" /></svelte:head>

<div class="app-shell">
  <aside class:open={menuOpen} class="sidebar">
    <div class="side-brand">
      <a href={profile?.role === 'PRICE_TRACKER' ? '/admin/price-tracking' : '/admin/dashboard'} class="brand">
        <img class="rtg-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>Procurement</span>
      </a>
    </div>
    <nav class="side-nav">
      {#if profile?.role !== 'PRICE_TRACKER'}
        <button class="nav-group" class:expanded={supplierOpen} onclick={() => supplierOpen = !supplierOpen} aria-expanded={supplierOpen}><span><Building2 size={17}/> Supplier registration</span>{#if supplierOpen}<ChevronDown size={16}/>{:else}<ChevronRight size={16}/>{/if}</button>
        {#if supplierOpen}{#each supplierLinks as [href, label, Icon]}
          {#if !['/admin/users/admin','/admin/users/vendors'].includes(href) || profile?.role === 'SYSTEM_ADMIN'}
            <a class="sub-link" class:active={page.url.pathname === href || (href === '/admin/suppliers' && page.url.pathname.startsWith('/admin/supplier/'))} {href} onclick={() => menuOpen = false}>
              <Icon /> <span>{label}</span>
            </a>
          {/if}
        {/each}{/if}
      {/if}
      <button class="nav-group" class:expanded={procurementOpen} onclick={() => procurementOpen = !procurementOpen} aria-expanded={procurementOpen}><span><ClipboardList size={17}/> Price Tracking</span>{#if procurementOpen}<ChevronDown size={16}/>{:else}<ChevronRight size={16}/>{/if}</button>
      {#if procurementOpen}{#each procurementLinks as [href, label, Icon]}
        <a class="sub-link" class:active={page.url.pathname === href} {href} onclick={() => menuOpen = false}><Icon/><span>{label}</span></a>
      {/each}{/if}
      {#if ['SYSTEM_ADMIN','PROCUREMENT_MANAGER'].includes(profile?.role)}
        <button class="nav-group" class:expanded={usersOpen} onclick={() => usersOpen = !usersOpen} aria-expanded={usersOpen}><span><UserCog size={17}/> User management</span>{#if usersOpen}<ChevronDown size={16}/>{:else}<ChevronRight size={16}/>{/if}</button>
        {#if usersOpen}<a class="sub-link" class:active={page.url.pathname === '/admin/users/vendors'} href="/admin/users/vendors" onclick={() => menuOpen = false}><Users/><span>Vendor accounts</span></a>
        {#if profile?.role === 'SYSTEM_ADMIN'}<a class="sub-link" class:active={page.url.pathname === '/admin/users/admin'} href="/admin/users/admin" onclick={() => menuOpen = false}><UserCog/><span>Admin accounts</span></a>{/if}{/if}
      {/if}
    </nav>
    <div class="side-footer">
      <div class="small"><strong>{profile?.full_name || 'Administrator'}</strong></div>
      <div class="small" style="color:#91a9bb">{profile?.role?.replaceAll('_',' ') || ''}</div>
      <button class="btn ghost sm" style="color:white;margin-top:10px" onclick={logout}><LogOut size={16}/> Sign out</button>
    </div>
  </aside>
  <main class="app-main">
    <header class="topbar">
      <div class="cluster">
        <button class="btn secondary sm mobile-menu" aria-label="Open menu" onclick={() => menuOpen = !menuOpen}><Menu size={18}/></button>
        <div>
          <strong>Supplier Management</strong>
          <div class="small muted">Rainbow Tourism Group</div>
        </div>
      </div>
      <div class="cluster"><NotificationMenu recipientId={profile?.id} recipientType="admin"/><span class="badge active">Secure workspace</span></div>
    </header>
    {#if toast}<div class:error-toast={!toast.success} class:success-toast={toast.success} class="admin-toast" role="status">{toast.message}</div>{/if}
    {@render children()}
  </main>
</div>

<style>
  .admin-toast{position:fixed;right:24px;top:88px;z-index:100;max-width:min(440px,calc(100vw - 40px));padding:13px 17px;border-radius:10px;color:#fff;font-size:.84rem;font-weight:700;box-shadow:0 12px 30px rgba(10,30,50,.2);animation:toast-in .2s ease-out}.success-toast{background:#28724c}.error-toast{background:#b92d32}@keyframes toast-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
</style>
