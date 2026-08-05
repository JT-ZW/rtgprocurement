<script lang="ts">
  import { Inbox } from '@lucide/svelte';
  let { title = 'Nothing here yet', message = 'Records will appear here when they become available.' } = $props();
</script>

<div class="empty">
  <Inbox size={34} strokeWidth={1.5} />
  <h3>{title}</h3>
  <p>{message}</p>
</div>
