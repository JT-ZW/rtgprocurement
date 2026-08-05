<script lang="ts">
  import { statusLabel } from '$lib/constants';
  let { value = '' }: { value?: string | null } = $props();
</script>

<span class="badge {value?.toLowerCase()}">{statusLabel(value)}</span>
