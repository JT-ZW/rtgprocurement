<script lang="ts">
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { ShieldCheck } from '@lucide/svelte';
  let { form }: { form?: { message?: string; email?: string } } = $props();
  let submitting = $state(false);
  const notice = $derived(page.url.searchParams.get('reason') === 'idle'
    ? 'You were signed out after 15 minutes of inactivity. Sign in to continue.'
    : page.url.searchParams.get('password') === 'reset'
      ? 'Your password was updated successfully. Sign in with your new password.'
      : page.url.searchParams.get('recovery') === 'expired'
        ? 'That password reset session has expired. Request a new secure link.'
        : page.url.searchParams.get('recovery') === 'failed'
          ? 'That password reset link is invalid or has expired.'
          : '');
</script>

<svelte:head><title>Procurement Login | RTG</title></svelte:head>
<div class="auth-shell">
  <section class="auth-art">
    <a class="brand" href="/"><img class="brand-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>Procurement</span></a>
    <div>
      <p class="eyebrow" style="color:#8cd7ef">Internal workspace</p>
      <h1>Supplier governance in one clear view.</h1>
      <p>Review applications, verify compliance, manage supplier risk, and report with confidence.</p>
    </div>
    <div class="cluster small"><ShieldCheck size={18}/> Authorised personnel only</div>
  </section>
  <main class="auth-panel">
    <form class="auth-form stack" method="POST" onsubmit={() => localStorage.setItem('rtg:last-authenticated-activity', String(Date.now()))} use:enhance={() => { submitting = true; return async ({ update }) => { await update(); submitting = false; }; }}>
      <div>
        <div class="brand-mark"><ShieldCheck size={20}/></div>
        <h2 style="margin-top:18px">Administrator login</h2>
        <p class="muted">Use your RTG procurement credentials.</p>
      </div>
      {#if notice}<div class="alert success">{notice}</div>{/if}
      {#if form?.message}<div class="alert error">{form.message}</div>{/if}
      <div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" value={form?.email || ''} required/></div>
      <div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required/></div>
      <a class="small" href="/admin/forgot-password" style="color:var(--blue);font-weight:700">Forgot your password?</a>
      <button class="btn" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in securely'}</button>
      <p class="small"><a href="/" class="muted">← Return to supplier website</a></p>
    </form>
  </main>
</div>
