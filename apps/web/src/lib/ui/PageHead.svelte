<script lang="ts">
  /**
   * The head of every screen. Its title, open view and way back go to the band at the top, which the shell draws
   * (lib/shell/head.svelte.ts); here stays the row under the band: the views of the screen (two to four, each with
   * an address) and its actions, always with their names, the main one last. `focus` hides the bottom menu of a
   * phone while the screen is open (a workout in progress).
   */
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import Icon from './Icon.svelte';
  import { useT } from '#lib/i18n/index.ts';
  import { useHead } from '#lib/shell/head.svelte.ts';

  let {
    title,
    sub = '',
    back,
    focus = false,
    views,
    current: chosen,
    lede,
    actions
  }: {
    title: string;
    /** One short line beside the title (a date, a state). */
    sub?: string;
    /** A screen further in: where back goes and its name. */
    back?: { href: string; label: string };
    focus?: boolean;
    /** Two to four views of the same thing, each with an address of its own. */
    views?: { href: string; label: string; icon?: string }[];
    /** The open view's href, when the address alone does not tell it (a view in the query). */
    current?: string;
    /** Richer content under the row (a lede that does not fit the band). */
    lede?: Snippet;
    actions?: Snippet;
    /** Ignored: kept so older screens compile. */
    mood?: string;
    mascot?: boolean;
  } = $props();
  const t = useT();
  const head = useHead();
  const current = $derived(chosen ?? views?.find((v) => v.href === page.url.pathname + page.url.search || v.href === page.url.pathname)?.href ?? views?.[0]?.href);
  $effect(() => {
    if (!head) return;
    head.title = title;
    head.sub = sub;
    head.back = back ?? null;
    head.view = views && views.length > 1 ? (views.find((v) => v.href === current)?.label ?? '') : '';
  });

  onMount(() => {
    if (!focus) return;
    document.documentElement.dataset.focus = '';
    return () => delete document.documentElement.dataset.focus;
  });
</script>

{#if !head}<h1 class="plain">{title}</h1>{/if}
{#if views || actions}
  <div class="under">
    {#if views}
      <nav class="views" aria-label={t('Views')}>
        <div class="segmented">
          {#each views as v (v.href)}
            <a href={v.href} aria-current={v.href === current ? 'page' : undefined}>
              {#if v.icon}<Icon name={v.icon} size={18} />{/if}{v.label}
            </a>
          {/each}
        </div>
      </nav>
    {/if}
    {#if actions}<div class="acts">{@render actions()}</div>{/if}
  </div>
{/if}
{#if lede}<div class="lede">{@render lede()}</div>{/if}

<style>
  .plain {
    margin-bottom: var(--space-5);
  }
  .under {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    margin: 0 0 var(--space-5);
  }
  .views {
    flex: 0 1 auto;
    min-width: 0;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-left: auto;
  }
  .lede {
    margin: 0 0 var(--space-5);
    color: var(--ink-2);
  }
  @media (max-width: 760px) {
    .views {
      flex-basis: 100%;
      overflow-x: auto;
    }
    .views :global(.segmented) {
      display: flex;
    }
    /* Four views fit a 360px phone: less padding, every one shown whole. */
    .views :global(.segmented > a) {
      flex: 1 0 auto;
      padding: 0 var(--space-2);
    }
    .acts {
      margin-left: 0;
    }
    /* On a phone the main action comes first. */
    .acts > :global(:is(.btn-primary, :has(> .btn-primary))) {
      order: -1;
    }
  }
</style>
