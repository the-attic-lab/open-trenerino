<script lang="ts">
  /**
   * The muscle map on a page of its own. Tap a muscle (on the body or in the list) to read what it is, where it lies,
   * what it does and which exercises of the library train it, as the main muscle or a helping one.
   */
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import type { DataOf } from '#lib/kit/index.ts';
  import { PageHead, useT } from '#lib/ui/index.ts';
  import { MUSCLES, type Muscle } from '#lib/training/library.ts';
  import { MUSCLE_INFO } from '#lib/training/muscles.ts';
  import BodyMap from '#lib/training/ui/BodyMap.svelte';
  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();
  const ids = Object.keys(MUSCLES) as Muscle[];
  const chosen = $derived((ids as string[]).includes(page.url.searchParams.get('m') ?? '') ? (page.url.searchParams.get('m') as Muscle) : null);
  const pick = (m: string) => goto(chosen === m ? '?' : `?m=${m}`, { replaceState: true, reset: false });
  const info = $derived(chosen ? MUSCLE_INFO[chosen] : null);
  const main = $derived(chosen ? data.library.filter((e) => e.muscles.includes(chosen)) : []);
  const helping = $derived(chosen ? data.library.filter((e) => !e.muscles.includes(chosen) && e.also.includes(chosen)) : []);
  const byName = (a: { name: string }, b: { name: string }) => t(a.name).localeCompare(t(b.name), t.locale);
</script>

<PageHead title={t('Muscles')} back={{ href: '/exercises', label: t('Exercises') }} />

<div class="atlas">
  <section class="card map">
    <BodyMap scores={chosen ? { [chosen]: 1 } : {}} colors={{ [chosen ?? '']: 'var(--accent)' }} {pick} selected={chosen} />
  </section>

  <div class="side">
    {#if info && chosen}
      <section class="card detail" aria-live="polite">
        <h2>{t(MUSCLES[chosen])}</h2>
        <p class="anat">{info.anatomy}</p>
        <dl>
          <dt>{t('Where')}</dt><dd>{t(info.where)}</dd>
          <dt>{t('What it does')}</dt><dd>{t(info.does)}</dd>
        </dl>
        {#if info.note}<p class="note">{t(info.note)}</p>{/if}
        {#if main.length}
          <h3>{t('Trains it most')}</h3>
          <ul>{#each [...main].sort(byName) as e (e.id)}<li><a href="/exercises?open={e.id}">{t(e.name)}</a></li>{/each}</ul>
        {/if}
        {#if helping.length}
          <h3>{t('Helps in')}</h3>
          <ul>{#each [...helping].sort(byName) as e (e.id)}<li><a href="/exercises?open={e.id}">{t(e.name)}</a></li>{/each}</ul>
        {/if}
      </section>
    {/if}
    <section class="card">
      <ul class="names" aria-label={t('Muscles')}>
        {#each ids as m (m)}
          <li><button type="button" aria-pressed={chosen === m} onclick={() => pick(m)}>{t(MUSCLES[m])}</button></li>
        {/each}
      </ul>
    </section>
  </div>
</div>

<style>
  .atlas {
    display: grid;
    gap: var(--space-4);
  }
  .map :global(svg) {
    display: block;
    width: 100%;
    max-width: 560px;
    margin: 0 auto;
  }
  .side {
    display: grid;
    gap: var(--space-4);
    align-content: start;
  }
  .detail h2 {
    margin: 0;
  }
  .anat {
    margin: 2px 0 var(--space-3);
    color: var(--ink-2);
    font-style: italic;
  }
  dl {
    display: grid;
    gap: 2px;
    margin: 0;
  }
  dt {
    margin-top: var(--space-2);
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  dd {
    margin: 0;
  }
  .note {
    margin: var(--space-3) 0 0;
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  h3 {
    margin: var(--space-4) 0 var(--space-1);
    font-size: var(--text-md);
    color: var(--ink-2);
    font-weight: 500;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .detail li a {
    display: flex;
    align-items: center;
    min-height: 40px;
    color: var(--ink);
    border-bottom: 1px solid var(--sep);
  }
  .names {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .names button {
    min-height: 40px;
    padding: 0 var(--space-3);
    border: 1px solid var(--field-border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font: inherit;
    font-size: var(--text-md);
    cursor: pointer;
  }
  .names button[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--accent-tint);
    color: var(--accent-ink);
  }
  @media (pointer: coarse) {
    .names button {
      min-height: var(--tap);
    }
  }
  @media (min-width: 961px) {
    .atlas {
      grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
      align-items: start;
    }
  }
</style>
