<script lang="ts">
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { LockKeyhole, CheckCircle2, Eye, EyeOff } from '@lucide/svelte';
  let { form }: { form?: { message?: string; email?: string; success?: boolean; verificationRequired?: boolean; verificationSent?: boolean } } = $props();
  let submitting = $state(false);
  let resendSubmitting = $state(false);
  let showPassword = $state(false);
  const notice = $derived(page.url.searchParams.get('reason') === 'idle'
    ? 'You were signed out after 15 minutes of inactivity. Sign in to continue.'
    : page.url.searchParams.get('password') === 'reset'
      ? 'Your password was updated successfully. Sign in with your new password.'
      : page.url.searchParams.get('recovery') === 'expired'
        ? 'That password reset session has expired. Request a new secure link.'
        : page.url.searchParams.get('recovery') === 'failed'
          ? 'That password reset link is invalid or has expired.'
          : page.url.searchParams.get('reason') === 'verification-failed'
            ? 'That verification link is invalid or has expired. Request a new verification email below.'
          : page.url.searchParams.get('reason') === 'account-exists'
            ? 'An account already exists for this email. Sign in below to continue or resume your supplier application.'
          : '');
  const prefilledEmail = $derived(page.url.searchParams.get('email') || '');
</script>

<svelte:head><title>Supplier Login | RTG</title></svelte:head>
<div class="auth-shell">
  <section class="auth-art">
    <a class="brand" href="/"><img class="brand-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>Supplier Portal</span></a>
    <div class="auth-art-copy">
      <p class="eyebrow" style="color:#8cd7ef">Welcome back</p>
      <h1>Keep your supplier relationship moving.</h1>
      <p>Track your application, manage documents, receive compliance alerts, and speak directly with procurement.</p>
      <div class="auth-points"><span>✓ Secure access</span><span>✓ Saved applications</span><span>✓ RTG procurement support</span></div>
    </div>
    <div class="cluster small"><CheckCircle2 size={18}/> Secure supplier access</div>
  </section>
  <main class="auth-panel">
    <form class="auth-form stack" method="POST" action="?/login" onsubmit={() => localStorage.setItem('rtg:last-authenticated-activity', String(Date.now()))} use:enhance={() => { submitting = true; return async ({ update }) => { await update(); submitting = false; }; }}>
      <div class="auth-heading">
        <div class="brand-mark"><LockKeyhole size={20}/></div>
        <h2 style="margin-top:18px">Welcome back</h2>
        <p class="muted">Sign in to manage your registration.</p>
      </div>
      {#if notice}<div class="alert success">{notice}</div>{/if}
      {#if form?.message && !form?.verificationRequired}<div class:success={form?.success} class="alert" class:error={!form?.success}>{form.message}</div>{/if}
      <div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" value={form?.email || prefilledEmail} required/></div>
      <div class="field"><label for="password">Password</label><div class="password-wrap"><input id="password" name="password" type={showPassword ? 'text' : 'password'} autocomplete="current-password" required/><button class="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onclick={() => showPassword = !showPassword}>{#if showPassword}<EyeOff size={18}/>{:else}<Eye size={18}/>{/if}</button></div></div>
      <a class="small" href="/vendor/forgot-password" style="color:var(--blue);font-weight:700">Forgot your password?</a>
      <button class="btn auth-submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in securely'}</button>
      <p class="small muted">New supplier? <a href="/register" style="color:var(--blue);font-weight:700">Create an account</a></p>
      <p class="small"><a href="/" class="muted">← Return to the website</a></p>
    </form>
    {#if form?.verificationRequired}
      <div class:success={form?.verificationSent} class="alert verification-alert" class:error={!form?.verificationSent}>
        <strong>{form?.verificationSent ? 'Verification email sent' : 'Email verification required'}</strong>
        <span>{form.message}</span>
        <form method="POST" action="?/resendVerification" use:enhance={() => { resendSubmitting = true; return async ({ update }) => { await update(); resendSubmitting = false; }; }}>
          <input type="hidden" name="email" value={form.email || prefilledEmail}/>
          <button class="btn secondary sm" disabled={resendSubmitting}>{resendSubmitting ? 'Sending…' : 'Resend verification email'}</button>
        </form>
      </div>
    {/if}
  </main>
</div>

<style>
  .auth-art-copy { max-width: 470px; }
  .auth-points { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-top: 24px; color: #d8f4ff; font-size: .88rem; }
  .auth-heading { margin-bottom: 4px; }
  .auth-submit { width: 100%; min-height: 48px; }
  .verification-alert { display: grid; gap: 8px; margin-top: 18px; }
  .password-wrap { position: relative; }
  .password-wrap input { width: 100%; padding-right: 46px; }
  .password-toggle { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); border: 0; background: transparent; color: #687386; cursor: pointer; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 7px; }
  .password-toggle:hover { background: #edf3f7; color: var(--blue); }
  @media (max-width: 760px) { .auth-shell { min-height: 100vh; } .auth-art { min-height: 250px; } }
</style>
