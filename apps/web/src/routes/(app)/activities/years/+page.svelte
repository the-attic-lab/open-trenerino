<script lang="ts">
  /** The years of running: on a computer a table whose whole row opens the year, on a phone a list. */
  import type { DataOf } from '#lib/kit/index.ts';
  import { EmptyState, PageHead, useT } from '#lib/ui/index.ts';
  import { clock } from '#lib/health/years.ts';
  import { goto } from '$app/navigation';
  import { activityViews } from '#lib/health/format.ts';
  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();
  const km = (m: number) => (m / 1000).toLocaleString(t.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const hours = (s: number) => t('{n} h', { n: Math.round(s / 3600).toLocaleString(t.locale) });
  const note = (y: number) => (y === data.current ? t('In progress') : y === data.first ? t('First year') : '');
</script>

<PageHead title={t('Activities')} current="/activities/years" views={activityViews(t)} />

{#if !data.years.length}
  <section class="card">
    <EmptyState title={t('No runs yet')}><p>{t('A year shows here after its first run.')}</p></EmptyState>
  </section>
{:else}
  <section class="card desk">
    <table class="table">
      <thead>
        <tr><th>{t('Year')}</th><th class="r">{t('Distance')}</th><th class="r">{t('Runs')}</th><th class="r">{t('Time')}</th><th class="r">{t('Best 10 km')}</th><th></th></tr>
      </thead>
      <tbody>
        {#each data.years as y (y.year)}
          <tr class:now={y.year === data.current} onclick={() => goto(`/activities/years/${y.year}`)}>
            <td><a href="/activities/years/{y.year}">{y.year}</a></td>
            <td class="r">{km(y.distanceM)} km</td>
            <td class="r">{y.runs.toLocaleString(t.locale)}</td>
            <td class="r">{hours(y.seconds)}</td>
            <td class="r">{y.best10k ? clock(y.best10k) : '–'}</td>
            <td class="muted">{note(y.year)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
  <div class="list-group phone">
    {#each data.years as y (y.year)}
      <a class="list-row" class:now={y.year === data.current} href="/activities/years/{y.year}">
        <span class="list-text">
          <span class="list-title">{y.year}{#if note(y.year)}<span class="muted">{` · ${note(y.year)}`}</span>{/if}</span>
          <span class="list-sub">{t.n(y.runs, '{n} run', '{n} runs')} · {hours(y.seconds)}</span>
        </span>
        <span class="list-end num">{km(y.distanceM)} km</span>
      </a>
    {/each}
  </div>
{/if}

<style>
  .table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-md);
    font-variant-numeric: tabular-nums;
  }
  .table th {
    text-align: left;
    font-weight: 500;
    font-size: var(--text-sm);
    color: var(--ink-2);
    padding: 0 var(--space-3) var(--space-2);
    border-bottom: 1px solid var(--sep);
  }
  .table td {
    padding: 12px var(--space-3);
    border-bottom: 1px solid var(--sep);
  }
  .table :is(th, td):first-child {
    padding-left: 0;
  }
  .table td a {
    color: var(--ink);
    font-weight: 500;
    text-decoration: none;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover td {
    background: var(--page);
  }
  tr.now td,
  .list-row.now {
    background: var(--accent-tint);
  }
  .r {
    text-align: right !important;
  }
  .num {
    font-variant-numeric: tabular-nums;
  }
  .phone {
    display: none;
  }
  @media (max-width: 600px) {
    .desk {
      display: none;
    }
    .phone {
      display: block;
    }
  }
</style>
