<script lang="ts">
  let {
    open = false,
    title = 'Confirm action',
    message = 'Are you sure?',
    confirmText = 'Confirm',
    danger = false,
    onconfirm,
    oncancel
  }: {
    open: boolean;
    title?: string;
    message?: string;
    confirmText?: string;
    danger?: boolean;
    onconfirm: () => void;
    oncancel: () => void;
  } = $props();
</script>

{#if open}
  <div class="backdrop" role="presentation" onclick={oncancel}>
    <div class="dialog card card-pad" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
      <h2 id="dialog-title">{title}</h2>
      <p class="muted">{message}</p>
      <div class="cluster" style="justify-content:flex-end">
        <button class="btn secondary" type="button" onclick={oncancel}>Cancel</button>
        <button class:danger class="btn" type="button" onclick={onconfirm}>{confirmText}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop { position: fixed; inset: 0; z-index: 80; background: rgba(3,15,29,.65); display: grid; place-items: center; padding: 20px; }
  .dialog { width: min(460px, 100%); }
  h2 { color: var(--navy); }
</style>
