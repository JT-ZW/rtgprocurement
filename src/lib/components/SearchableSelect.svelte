<script lang="ts">
  import { Search, ChevronDown, Check } from '@lucide/svelte';

  type Option = {
    value: string;
    label: string;
    description?: string;
  };

  let {
    id,
    name,
    options = [],
    value = $bindable(''),
    placeholder = 'Search and select',
    required = false,
    onselect
  }: {
    id: string;
    name?: string;
    options?: Option[];
    value?: string;
    placeholder?: string;
    required?: boolean;
    onselect?: (value: string) => void;
  } = $props();

  let open = $state(false);
  let query = $state('');
  let activeIndex = $state(0);
  const selected = $derived(options.find((option) => option.value === value));
  const filtered = $derived(options.filter((option) =>
    `${option.label} ${option.description || ''}`.toLowerCase().includes(query.trim().toLowerCase())
  ));

  function showOptions() {
    query = '';
    activeIndex = 0;
    open = true;
  }

  function choose(option: Option) {
    value = option.value;
    query = '';
    open = false;
    onselect?.(option.value);
  }

  function handleInput(event: Event) {
    query = (event.currentTarget as HTMLInputElement).value;
    activeIndex = 0;
    open = true;
    if (value) {
      value = '';
      onselect?.('');
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      open = true;
      activeIndex = Math.min(activeIndex + 1, Math.max(0, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = Math.max(0, activeIndex - 1);
    } else if (event.key === 'Enter' && open && filtered[activeIndex]) {
      event.preventDefault();
      choose(filtered[activeIndex]);
    } else if (event.key === 'Escape') {
      open = false;
      query = '';
    }
  }
</script>

<div class="searchable-select" class:open>
  {#if name}<input type="hidden" {name} value={value}/>{/if}
  <div class="search-control">
    <Search size={17} aria-hidden="true"/>
    <input
      {id}
      type="text"
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={open}
      aria-controls={`${id}-options`}
      aria-activedescendant={open && filtered[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
      value={open ? query : selected?.label || ''}
      {placeholder}
      {required}
      autocomplete="off"
      onfocus={showOptions}
      oninput={handleInput}
      onkeydown={handleKeydown}
      onblur={() => setTimeout(() => { open = false; query = ''; }, 120)}
    />
    <button type="button" aria-label="Show product options" tabindex="-1" onmousedown={(event) => event.preventDefault()} onclick={() => open ? (open = false) : showOptions()}>
      <ChevronDown size={17} aria-hidden="true"/>
    </button>
  </div>
  {#if open}
    <div class="options" id={`${id}-options`} role="listbox">
      {#each filtered as option, index}
        <button
          id={`${id}-option-${index}`}
          type="button"
          role="option"
          aria-selected={option.value === value}
          class:active={index === activeIndex}
          onmousedown={(event) => event.preventDefault()}
          onmouseenter={() => activeIndex = index}
          onclick={() => choose(option)}
        >
          <span><strong>{option.label}</strong>{#if option.description}<small>{option.description}</small>{/if}</span>
          {#if option.value === value}<Check size={16} aria-hidden="true"/>{/if}
        </button>
      {:else}
        <p>No matching products</p>
      {/each}
    </div>
  {/if}
</div>

<style>
  .searchable-select { position: relative; min-width: 0; }
  .search-control { display: flex; align-items: center; min-height: 52px; padding: 0; border: 1px solid #cbd8e3; border-radius: 10px; background: #fff; color: #71849a; transition: border-color .15s ease, box-shadow .15s ease; }
  .searchable-select.open .search-control, .search-control:focus-within { border-color: #1d6f9f; box-shadow: 0 0 0 3px rgba(29, 111, 159, .12); }
  .search-control > :global(svg) { flex: 0 0 auto; margin-left: 14px; }
  .search-control input { flex: 1; min-width: 0; min-height: 50px; padding: 0 8px; border: 0; outline: 0; background: transparent; color: #102a43; font: inherit; box-shadow: none; }
  .search-control button { display: grid; place-items: center; width: 42px; min-height: 50px; padding: 0; border: 0; background: transparent; color: #71849a; cursor: pointer; }
  .options { position: absolute; z-index: 70; top: calc(100% + 6px); left: 0; right: 0; max-height: 280px; overflow-y: auto; padding: 5px; border: 1px solid #dce4ea; border-radius: 10px; background: #fff; box-shadow: 0 16px 38px rgba(16, 42, 67, .16); }
  .options button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 10px 11px; border: 0; border-radius: 7px; background: transparent; color: #102a43; text-align: left; cursor: pointer; }
  .options button:hover, .options button.active { background: #edf5fa; }
  .options span { display: grid; gap: 2px; min-width: 0; }
  .options strong { overflow: hidden; font-size: .83rem; text-overflow: ellipsis; white-space: nowrap; }
  .options small { color: #71849a; font-size: .7rem; }
  .options p { margin: 0; padding: 14px 11px; color: #71849a; font-size: .78rem; }
</style>
