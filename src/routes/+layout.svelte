<script lang="ts">
  import { dev } from '$app/environment';
  import { injectAnalytics } from '@vercel/analytics/sveltekit';
  import '../app.css';
  import SessionTimeout from '$lib/components/SessionTimeout.svelte';
  let { children } = $props();

  injectAnalytics({ mode: dev ? 'development' : 'production' });
</script>

<svelte:head>
  <title>RTG Supplier Portal</title>
  <meta name="description" content="Rainbow Tourism Group supplier registration and procurement portal" />
</svelte:head>

<SessionTimeout />
{@render children()}
