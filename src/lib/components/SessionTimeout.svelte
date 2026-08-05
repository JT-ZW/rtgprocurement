<script lang="ts">
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onDestroy } from 'svelte';
  import { getSupabase } from '$lib/supabase';

  const IDLE_LIMIT_MS = 15 * 60 * 1000;
  const CHECK_INTERVAL_MS = 30 * 1000;
  const STORAGE_KEY = 'rtg:last-authenticated-activity';
  let cleanup = () => {};
  let expiring = false;

  function isProtected() {
    const path = page.url.pathname;
    const privateArea = path.startsWith('/admin/') || path.startsWith('/vendor/') || (path === '/register' && Boolean(page.data.user));
    return privateArea && !path.includes('/login') && !path.includes('/forgot-password');
  }

  async function expireSession() {
    if (expiring) return;
    expiring = true;
    localStorage.removeItem(STORAGE_KEY);
    await getSupabase().auth.signOut({ scope: 'local' });
    const login = page.url.pathname.startsWith('/admin/') ? '/admin/login' : '/vendor/login';
    await goto(`${login}?reason=idle`, { replaceState: true, invalidateAll: true });
    expiring = false;
  }

  function armTimeout() {
    cleanup();
    cleanup = () => {};
    if (!isProtected()) return;

    const recordActivity = () => localStorage.setItem(STORAGE_KEY, String(Date.now()));
    const onActivity = () => {
      const previous = Number(localStorage.getItem(STORAGE_KEY) || 0);
      if (Date.now() - previous > 2000) recordActivity();
    };
    const check = () => {
      const lastActivity = Number(localStorage.getItem(STORAGE_KEY) || 0);
      if (lastActivity && Date.now() - lastActivity >= IDLE_LIMIT_MS) void expireSession();
    };

    const previousActivity = Number(localStorage.getItem(STORAGE_KEY) || 0);
    if (previousActivity && Date.now() - previousActivity >= IDLE_LIMIT_MS) {
      void expireSession();
      return;
    }
    recordActivity();

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((event) => window.addEventListener(event, onActivity, { passive: true }));
    window.addEventListener('storage', check);
    document.addEventListener('visibilitychange', check);
    const interval = window.setInterval(check, CHECK_INTERVAL_MS);

    cleanup = () => {
      events.forEach((event) => window.removeEventListener(event, onActivity));
      window.removeEventListener('storage', check);
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(interval);
    };
  }

  afterNavigate(armTimeout);
  onDestroy(() => cleanup());
</script>
