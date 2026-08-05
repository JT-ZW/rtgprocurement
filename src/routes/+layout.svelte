<script lang="ts">
  import '../app.css';
  import SessionTimeout from '$lib/components/SessionTimeout.svelte';
  let { children } = $props();
</script>

<svelte:head>
  <title>RTG Supplier Portal</title>
  <meta name="description" content="Rainbow Tourism Group supplier registration and procurement portal" />
</svelte:head>

<SessionTimeout />
{@render children()}
