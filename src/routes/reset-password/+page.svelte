<script lang="ts">
  import { enhance } from '$app/forms';
  import { Eye, EyeOff } from '@lucide/svelte';

  let { form, data }: {
    form?: { message?: string; success?: boolean };
    data: { portal: 'admin' | 'vendor' };
  } = $props();
  let showPassword = $state(false);
  let showConfirm = $state(false);
</script>

<svelte:head><title>Choose New Password | RTG</title></svelte:head>

<main class="auth-panel" style="min-height:100vh">
  <form class="auth-form card card-pad stack" method="POST" use:enhance>
    <div class="brand"><span class="brand-mark">RTG</span><span>Secure account</span></div>
    <div>
      <h2>Choose a new password</h2>
      <p class="muted">Use at least 12 characters with uppercase, lowercase, number, and special characters.</p>
    </div>
    {#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}
    <div class="field"><label for="password">New password</label><div class="password-wrap"><input id="password" name="password" type={showPassword ? 'text' : 'password'} minlength="12" maxlength="128" autocomplete="new-password" required/><button class="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onclick={() => showPassword = !showPassword}>{#if showPassword}<EyeOff size={18}/>{:else}<Eye size={18}/>{/if}</button></div></div>
    <div class="field"><label for="confirm">Confirm new password</label><div class="password-wrap"><input id="confirm" name="confirm" type={showConfirm ? 'text' : 'password'} minlength="12" maxlength="128" autocomplete="new-password" required/><button class="password-toggle" type="button" aria-label={showConfirm ? 'Hide confirmed password' : 'Show confirmed password'} onclick={() => showConfirm = !showConfirm}>{#if showConfirm}<EyeOff size={18}/>{:else}<Eye size={18}/>{/if}</button></div></div>
    <button class="btn">Update password</button>
    <a class="small muted" href={`/${data.portal}/login`}>Back to {data.portal === 'admin' ? 'administrator' : 'supplier'} login</a>
  </form>
</main>

<style>
  .password-wrap{position:relative}.password-wrap input{width:100%;padding-right:46px}.password-toggle{position:absolute;right:7px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:7px;background:transparent;color:#687386;cursor:pointer}.password-toggle:hover{background:#edf3f7;color:var(--blue)}
</style>
