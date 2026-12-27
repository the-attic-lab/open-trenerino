<script lang="ts">
  import { useT } from '#lib/ui/index.ts';
  import { fmtN } from '../gym';
  import { MUSCLES, type Muscle } from '../library';
  import BodyMap from './BodyMap.svelte';

  /** Sets per muscle: the body map and the top muscles with bars. */
  let { load, empty }: { load: Partial<Record<Muscle, number>>; empty: string } = $props();
  const t = useT();
  let why = $state(false);
  const rows = $derived((Object.entries(load) as [Muscle, number][]).sort((a, b) => b[1] - a[1]));
  const max = $derived(rows[0]?.[1] ?? 1);
  const scores = $derived(Object.fromEntries(rows.map(([k, v]) => [k, v / max])));
</script>

{#if !rows.length}
  <div class="muted small">{empty}</div>
{:else}
  <div class="map-wrap">
    <a class="mapl" href="/exercises/muscles" aria-label={t('The muscle map, with what each muscle does')}><BodyMap {scores} /></a>
    <div class="mlist">
      {#each rows.slice(0, 7) as [k, v], i (k)}
        <div class="mrow"><span>{t(MUSCLES[k])}</span><b>{fmtN(v, t.locale)}</b><div class="bar"><i style:width="{Math.round((v / max) * 100)}%" style:animation-delay="{i * 50}ms"></i></div></div>
      {/each}
      <div class="wide how">
        <button type="button" class="why" aria-expanded={why} aria-label={t('How is it counted?')} onclick={() => (why = !why)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M12 3.9c4.5 0 8.1 3.6 8.1 8.1s-3.6 8.1-8.1 8.1-8.1-3.6-8.1-8.1 3.6-8.1 8.1-8.1ZM12 11v5.2M12 7.9h.1" /></svg>
        </button>
        {#if why}<span>{t('Number of sets; helping muscles count half a set.')}</span>{/if}

<style>
  .mapl {
    display: block;
    color: inherit;
  }
  .how {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    font-size: var(--text-xs);
    color: var(--ink-2);
  }
  .why {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    margin-left: -7px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
  }
  .why::after {
    content: '';
    position: absolute;
    inset: -6px;
  }
  .why {
    position: relative;
  }
  .why svg {
    width: 18px !important;
    height: 18px !important;
  }
</style>
      </div>
    </div>
  </div>
{/if}

<style>
  .how {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    font-size: var(--text-xs);
    color: var(--ink-2);
  }
  .why {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    margin-left: -7px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
  }
  .why::after {
    content: '';
    position: absolute;
    inset: -6px;
  }
  .why {
    position: relative;
  }
  .why svg {
    width: 18px !important;
    height: 18px !important;
  }
</style>
