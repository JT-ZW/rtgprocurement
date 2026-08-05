<script lang="ts">
  import { enhance } from '$app/forms';

  let { form, data }: {
    form?: { message?: string; success?: boolean };
    data: { portal: 'admin' | 'vendor' };
  } = $props();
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
    <div class="field"><label for="password">New password</label><input id="password" name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required/></div>
    <div class="field"><label for="confirm">Confirm new password</label><input id="confirm" name="confirm" type="password" minlength="12" maxlength="128" autocomplete="new-password" required/></div>
    <button class="btn">Update password</button>
    <a class="small muted" href={`/${data.portal}/login`}>Back to {data.portal === 'admin' ? 'administrator' : 'supplier'} login</a>
  </form>
</main>
