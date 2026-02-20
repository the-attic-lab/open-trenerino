<script lang="ts">
  import type { Snippet } from 'svelte';
  import Penguin from '#lib/Penguin.svelte';

  /**
   * "Nothing here yet": the penguin beside a heading and what to do about it. The children are the body (a
   * sentence, a button). `level` keeps the page's heading order.
   */
  let {
    title,
    level = 2,
    size = 88,
    children
  }: { title: string; level?: 1 | 2 | 3; mood?: string; mascotLabel?: string; size?: number; children?: Snippet } = $props();
</script>

<div class="empty">
  <Penguin {size} />
  <div class="body">
    <svelte:element this={`h${level}`} class="title">{title}</svelte:element>
    {@render children?.()}
  </div>
</div>

<style>
  .empty {
    display: flex;
    gap: var(--space-5);
    align-items: center;
  }
  .body {
    display: grid;
    gap: var(--space-3);
    justify-items: start;
    max-width: 60ch;
  }
  .title {
    margin: 0;
    font-size: var(--text-xl);
  }
  .body :global(p) {
    margin: 0;
  }
  @media (max-width: 560px) {
    .empty {
      flex-direction: column;
      align-items: flex-start;
    }
  }
</style>
