<script lang="ts">
  import { enhance } from '$app/forms';
  let { form }: { form?: { message?: string; success?: boolean } } = $props();
</script>
<svelte:head><title>Reset Supplier Password | RTG</title></svelte:head>
<main class="auth-panel" style="min-height:100vh"><form class="auth-form card card-pad stack" method="POST" use:enhance><div class="brand"><span class="brand-mark">RTG</span><span>Supplier Portal</span></div><div><h2>Forgot your password?</h2><p class="muted">We will send a secure reset link to your registered email.</p></div>{#if form?.message}<div class:success={form.success} class:error={!form.success} class="alert">{form.message}</div>{/if}<div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" required/></div><button class="btn">Send reset link</button><a class="small muted" href="/vendor/login">← Back to supplier login</a></form></main>
