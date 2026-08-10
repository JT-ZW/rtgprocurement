<script lang="ts">
  let { label = 'Drag and drop your file here or', hint = 'PDF, JPG, or PNG · max 5 MB', fileName = '', busy = false, onfile }: {
    label?: string; hint?: string; fileName?: string; busy?: boolean; onfile: (file: File) => void;
  } = $props();
  let input: HTMLInputElement;
  function select(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (file) onfile(file);
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) onfile(file);
  }
</script>

<div class="upload-zone" class:uploading={busy} role="button" tabindex="0" aria-label={label}
  ondragover={(event) => event.preventDefault()} ondrop={drop}
  onclick={() => input?.click()} onkeydown={(event) => (event.key === 'Enter' || event.key === ' ') && input?.click()}>
  <input bind:this={input} type="file" accept=".pdf,.jpg,.jpeg,.png" onchange={select} hidden />
  <span class="upload-zone-icon">↥</span>
  <strong>{busy ? 'Uploading…' : fileName || label}</strong>
  <small>{fileName ? 'Click to replace this file' : hint}</small>
</div>

<style>
  .upload-zone{min-height:104px;border:1.5px dashed #b9c9d4;border-radius:12px;background:#f8fbfc;display:grid;place-items:center;align-content:center;gap:5px;padding:15px;text-align:center;cursor:pointer;transition:.18s ease;color:var(--navy)}
  .upload-zone:hover,.upload-zone:focus-visible{border-color:var(--blue-2);background:#fffaf3;outline:none;box-shadow:0 0 0 3px rgba(166,118,67,.12)}
  .upload-zone.uploading{opacity:.65;pointer-events:none}.upload-zone-icon{width:30px;height:30px;display:grid;place-items:center;border-radius:8px;background:#e6f2f8;color:var(--blue);font-size:1.35rem;font-weight:800}.upload-zone strong{font-size:.84rem}.upload-zone small{color:var(--muted);font-size:.72rem}
</style>
