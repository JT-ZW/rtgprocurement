<script lang="ts">
  import { onMount } from 'svelte';
  import { Bell, CheckCheck } from '@lucide/svelte';
  import { getSupabase } from '$lib/supabase';
  import { formatDateTime } from '$lib/constants';

  let { recipientId, recipientType }: { recipientId?: string; recipientType: 'admin' | 'vendor' } = $props();
  let open = $state(false);
  let items = $state<any[]>([]);
  const db = () => getSupabase();
  const unread = $derived(items.filter((item) => !item.is_read).length);

  async function load() {
    if (!recipientId) return;
    const types = recipientType === 'vendor' ? ['vendor', 'supplier'] : ['admin'];
    const { data } = await db().from('notifications').select('*')
      .eq('recipient_id', recipientId).in('recipient_type', types)
      .is('deleted_at', null).order('created_at', { ascending: false }).limit(30);
    items = data || [];
  }
  async function markAllRead() {
    if (!recipientId) return;
    await db().from('notifications').update({ is_read: true, read_at: new Date().toISOString() })
      .eq('recipient_id', recipientId).eq('is_read', false);
    items = items.map((item) => ({ ...item, is_read: true }));
  }
  async function openItem(item: any) {
    if (!item.is_read) {
      await db().from('notifications').update({ is_read: true, read_at: new Date().toISOString() }).eq('id', item.id);
      item.is_read = true;
      items = [...items];
    }
    if (typeof item.action_url === 'string' && item.action_url.startsWith('/') && !item.action_url.startsWith('//')) {
      window.location.href = item.action_url;
    }
  }
  onMount(load);
</script>

<div class="notifications">
  <button class="bell" aria-label={`Notifications, ${unread} unread`} onclick={() => open = !open}>
    <Bell size={19}/>{#if unread}<span>{unread > 9 ? '9+' : unread}</span>{/if}
  </button>
  {#if open}
    <div class="panel card">
      <div class="split panel-head"><strong>Notifications</strong><button class="btn ghost sm" onclick={markAllRead}><CheckCheck size={15}/> Mark all read</button></div>
      <div class="list">
        {#each items as item}
          <button class:unread={!item.is_read} onclick={() => openItem(item)}>
            <strong>{item.title}</strong><span>{item.message}</span><small>{formatDateTime(item.created_at)}</small>
          </button>
        {:else}<div class="empty small">No notifications</div>{/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .notifications{position:relative}.bell{width:39px;height:39px;border:1px solid var(--line);background:white;border-radius:9px;display:grid;place-items:center;cursor:pointer;position:relative}.bell span{position:absolute;right:-5px;top:-6px;background:var(--danger);color:white;font-size:.65rem;border-radius:99px;padding:2px 5px;border:2px solid white}.panel{position:absolute;right:0;top:48px;width:min(390px,calc(100vw - 28px));z-index:60;box-shadow:var(--shadow);overflow:hidden}.panel-head{padding:12px 14px;border-bottom:1px solid var(--line)}.list{max-height:430px;overflow:auto}.list>button{width:100%;border:0;border-bottom:1px solid var(--line);background:white;text-align:left;padding:12px 14px;display:grid;gap:4px;cursor:pointer}.list>button.unread{background:#edf8fc}.list span,.list small{font-size:.78rem;color:var(--muted)}.empty{padding:35px}
</style>
