<script lang="ts">
  /** "How to do it?": knowledge needed once, behind a quiet button that opens a window with short steps. */
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';
  import { useT } from '#lib/i18n/index.ts';
  let { title, children }: { title: string; children: Snippet } = $props();
  const t = useT();
  let open = $state(false);
</script>

<button type="button" class="howto" onclick={() => (open = true)}><Icon name="howto" size={18} />{t('How to do it?')}</button>
{#if open}
  <Sheet {title} onclose={() => (open = false)}>
    <div class="steps">{@render children()}</div>
  </Sheet>
{/if}

<style>
  .howto {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: var(--tap);
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink-2);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  .howto:hover {
    color: var(--ink);
  }
  .steps :global(ol) {
    margin: 0;
    padding-left: 1.2em;
    display: grid;
    gap: var(--space-2);
  }
</style>
