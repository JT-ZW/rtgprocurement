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
    ['/admin/price-tracking', 'Price tracking', Tags]
  ] as const;
  let supplierOpen = $state(true);
  let procurementOpen = $state(true);
  let usersOpen = $state(true);

  async function logout() {
    await getSupabase().auth.signOut();
    await goto('/admin/login');
  }
</script>

<svelte:head><meta name="robots" content="noindex, nofollow, noarchive" /></svelte:head>

<div class="app-shell">
  <aside class:open={menuOpen} class="sidebar">
    <div class="side-brand">
      <a href="/admin/dashboard" class="brand">
        <img class="rtg-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>Procurement</span>
      </a>
    </div>
    <nav class="side-nav">
      <button class="nav-group" class:expanded={supplierOpen} onclick={() => supplierOpen = !supplierOpen} aria-expanded={supplierOpen}><span><Building2 size={17}/> Supplier registration</span>{#if supplierOpen}<ChevronDown size={16}/>{:else}<ChevronRight size={16}/>{/if}</button>
      {#if supplierOpen}{#each supplierLinks as [href, label, Icon]}
        {#if !['/admin/users/admin','/admin/users/vendors'].includes(href) || profile?.role === 'SYSTEM_ADMIN'}
          <a class="sub-link" class:active={page.url.pathname === href || (href === '/admin/suppliers' && page.url.pathname.startsWith('/admin/supplier/'))} {href} onclick={() => menuOpen = false}>
            <Icon /> <span>{label}</span>
          </a>
        {/if}
      {/each}{/if}
      <button class="nav-group" class:expanded={procurementOpen} onclick={() => procurementOpen = !procurementOpen} aria-expanded={procurementOpen}><span><ClipboardList size={17}/> Price Tracking</span>{#if procurementOpen}<ChevronDown size={16}/>{:else}<ChevronRight size={16}/>{/if}</button>
      {#if procurementOpen}{#each procurementLinks as [href, label, Icon]}
        <a class="sub-link" class:active={page.url.pathname === href} {href} onclick={() => menuOpen = false}><Icon/><span>{label}</span><em>New</em></a>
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
    {@render children()}
  </main>
</div>
