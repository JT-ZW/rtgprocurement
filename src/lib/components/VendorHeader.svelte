<script lang="ts">
  import { goto } from '$app/navigation';
  import { getSupabase } from '$lib/supabase';
  import { LogOut } from '@lucide/svelte';
  import NotificationMenu from './NotificationMenu.svelte';
  let { company = 'Supplier portal', supplierId }: { company?: string; supplierId?: string } = $props();
  async function logout() {
    await getSupabase().auth.signOut();
    await goto('/vendor/login');
  }
</script>

<svelte:head><meta name="robots" content="noindex, nofollow, noarchive" /></svelte:head>

<header class="vendor-head">
  <div class="container split">
    <a href="/vendor/dashboard" class="brand"><img class="brand-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>{company}</span></a>
    <nav class="cluster small">
      <a href="/vendor/dashboard">Dashboard</a>
      <a href="/vendor/profile">Profile</a>
      <a href="/vendor/documents">Documents</a>
      <a href="/vendor/messages">Messages</a>
      <NotificationMenu recipientId={supplierId} recipientType="vendor"/>
      <button class="btn secondary sm" onclick={logout}><LogOut size={15}/> Sign out</button>
    </nav>
  </div>
</header>

<style>
  .vendor-head { background: white; min-height: 70px; display:flex;align-items:center;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:20; }
  nav a { color: var(--muted); font-weight: 700; }
  nav a:hover { color: var(--blue); }
  @media(max-width:700px){ nav a { display:none; } .brand span:last-child { display:none; } }
</style>
