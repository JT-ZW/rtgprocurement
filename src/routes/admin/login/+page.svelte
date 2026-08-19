<script lang="ts">
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { ShieldCheck, Eye, EyeOff, LoaderCircle } from '@lucide/svelte';
  let { form }: { form?: { message?: string; email?: string } } = $props();
  let submitting = $state(false);
  let showPassword = $state(false);
  const notice = $derived(page.url.searchParams.get('reason') === 'idle'
    ? 'You were signed out after 15 minutes of inactivity. Sign in to continue.'
    : page.url.searchParams.get('password') === 'reset'
      ? 'Your password was updated successfully. Sign in with your new password.'
      : page.url.searchParams.get('recovery') === 'expired'
        ? 'That password reset session has expired. Request a new secure link.'
        : page.url.searchParams.get('recovery') === 'failed'
          ? 'That password reset link is invalid or has expired.'
        : '');

  function beginSignIn() {
    if (submitting) return;
    localStorage.setItem('rtg:last-authenticated-activity', String(Date.now()));
    submitting = true;
  }

  function finishSignIn() {
    submitting = false;
  }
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
    <form class="auth-form stack" method="POST" use:enhance={() => { beginSignIn(); return async ({ update }) => { await update(); finishSignIn(); }; }}>
      <div>
        <div class="brand-mark"><ShieldCheck size={20}/></div>
        <h2 style="margin-top:18px">Administrator login</h2>
        <p class="muted">Use your RTG procurement credentials.</p>
      </div>
      {#if notice}<div class="alert success">{notice}</div>{/if}
      {#if form?.message}<div class="alert error">{form.message}</div>{/if}
      <div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" value={form?.email || ''} required/></div>
      <div class="field"><label for="password">Password</label><div class="password-wrap"><input id="password" name="password" type={showPassword ? 'text' : 'password'} autocomplete="current-password" required/><button class="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onclick={() => showPassword = !showPassword}>{#if showPassword}<EyeOff size={18}/>{:else}<Eye size={18}/>{/if}</button></div></div>
      <a class="small" href="/admin/forgot-password" style="color:var(--blue);font-weight:700">Forgot your password?</a>
      <button class="btn" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in securely'}</button>
      <p class="small"><a href="/" class="muted">← Return to supplier website</a></p>
    </form>
  </main>
</div>
{#if submitting}
  <div class="signin-backdrop" role="dialog" aria-modal="true" aria-labelledby="signin-title">
    <section class="signin-modal">
      <LoaderCircle size={29} class="spin" />
      <h2 id="signin-title" aria-live="polite">Signing in…</h2>
    </section>
  </div>
{/if}
<style>
  .password-wrap { position: relative; }
  .password-wrap input { width: 100%; padding-right: 46px; }
  .password-toggle { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); border: 0; background: transparent; color: #687386; cursor: pointer; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 7px; }
  .password-toggle:hover { background: #edf3f7; color: var(--blue); }
  .signin-backdrop { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 24px; background: rgba(45, 31, 22, .48); backdrop-filter: blur(4px); }
  .signin-modal { display: flex; align-items: center; justify-content: center; gap: 14px; width: min(300px, 100%); padding: 27px 30px; border: 1px solid rgba(214, 169, 94, .45); border-radius: 16px; color: #70421c; background: #fff; box-shadow: 0 24px 70px rgba(45, 31, 22, .22); }
  .signin-modal h2 { margin: 0; color: var(--navy); font-size: 1.2rem; }
  :global(.spin) { animation: signin-spin .9s linear infinite; }
  @keyframes signin-spin { to { transform: rotate(360deg); } }
</style>
