<script lang="ts">
  /**
   * Activities: one big number (kilometres run this week, with the change against the last one), the weeks as bars,
   * then every activity in one table whose whole row opens it. Sorting is by the column headings.
   */
  import type { DataOf } from '#lib/kit/index.ts';
  import { EmptyState, PageHead, useT } from '#lib/ui/index.ts';
  import { hms, km, pace, sportLabel } from '#lib/health/format.ts';
  import { goto } from '$app/navigation';
  import { PACED } from '#lib/health/activity.ts';
  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();
  const thisWeek = $derived(data.weeks.at(-1));
  const lastWeek = $derived(data.weeks.at(-2));
  // Against the last week only once this one is over (on Sunday): a week just begun is no drop.
  const weekOver = $derived(new Date().getDay() === 0);
  const change = $derived(weekOver && thisWeek && lastWeek && lastWeek.km > 0 ? Math.round(((thisWeek.km - lastWeek.km) / lastWeek.km) * 100) : null);
  const maxKm = $derived(Math.max(1, ...data.weeks.map((w) => w.km)));
  const nf = (n: number, d = 1) => n.toLocaleString(t.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  const day = (s: string) => new Date(`${s.slice(0, 10)}T12:00:00Z`).toLocaleDateString(t.locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekLabel = (w: string) => new Date(`${w}T12:00:00Z`).toLocaleDateString(t.locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });

  type Col = 'date' | 'name' | 'distance' | 'time' | 'pace' | 'hr';
  let sort = $state<{ col: Col; desc: boolean }>({ col: 'date', desc: true });
  const val = (r: (typeof data.rows)[number], c: Col): number | string =>
    c === 'date' ? r.start_time_local : c === 'name' ? (r.name ?? r.sport) : c === 'distance' ? (r.distance_m ?? -1) : c === 'time' ? (r.duration_s ?? -1) : c === 'pace' ? (r.distance_m && r.duration_s ? r.duration_s / r.distance_m : 1e9) : (r.avg_hr ?? -1);
  const rows = $derived(
    [...data.rows].sort((a, b) => {
      const x = val(a, sort.col);
      const y = val(b, sort.col);
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.desc ? -c : c;
    })
  );
  const by = (col: Col) => (sort = { col, desc: sort.col === col ? !sort.desc : col === 'date' });
  const aria = (col: Col) => (sort.col === col ? (sort.desc ? 'descending' : 'ascending') : undefined);
  const arrow = (col: Col) => (sort.col === col ? (sort.desc ? ' ↓' : ' ↑') : '');
  /** Pace for running and walking, speed for the rest (a ride at 2:08 /km reads as nothing). */
  const paceOrSpeed = (a: (typeof data.rows)[number]) =>
    PACED.includes(a.sport) ? pace(a.distance_m, a.duration_s) : a.distance_m && a.duration_s ? `${nf((a.distance_m / a.duration_s) * 3.6)} km/h` : null;
  const open = (id: string) => goto(`/activities/${encodeURIComponent(id)}`);
</script>

<PageHead
  title={t('Activities')}
  current={data.kind === 'all' ? '/activities' : `/activities?kind=${data.kind}`}
  views={[
    { href: '/activities', label: t('All') },
    { href: '/activities?kind=running', label: t('Running') },
    { href: '/activities?kind=other', label: t('Other') }
  ]} />

{#if !data.total.n && data.kind === 'all'}
  <section class="card">
    <EmptyState title={t('No activities yet')}>
      <p>{t('Connect Garmin and your activities come in by themselves.')}</p>
      <a class="btn-primary" href="/settings/connections">{t('Connect Garmin')}</a>
    </EmptyState>
  </section>
{:else}
  <div class="top">
    <section class="card run">
      <p class="label">{t('Run this week')}</p>
      <p class="value num">{nf(thisWeek?.km ?? 0)} <small>km</small>{#if change != null}<span class="change" class:up={change > 0} class:down={change < 0}>{change > 0 ? '+' : ''}{change}% {t('to last week')}</span>{/if}</p>
      <p class="line">
        {#if thisWeek?.runs}{t.n(thisWeek.runs, '{n} run', '{n} runs')} · {hms(thisWeek.seconds || null)} · {/if}{t('last week {n} km', { n: nf(lastWeek?.km ?? 0) })}
      </p>
      <div class="bars" role="img" aria-label={t('Kilometres a week, the last 12 weeks')}>
        {#each data.weeks as w, i (w.week)}
          <div class="bar" title="{weekLabel(w.week)}: {nf(w.km)} km">
            <span class="fill" class:now={i === data.weeks.length - 1} style:height="{Math.max(2, (w.km / maxKm) * 100)}%"></span>
          </div>
        {/each}
      </div>
      <div class="axis"><span>{weekLabel(data.weeks[0].week)}</span><span>{t('this week')}</span></div>
    </section>
  </div>

  <section class="card list">
    <div class="scroll">
      <table class="table">
        <thead>
          <tr>
            <th aria-sort={aria('date')}><button onclick={() => by('date')}>{t('Date')}{arrow('date')}</button></th>
            <th aria-sort={aria('name')}><button onclick={() => by('name')}>{t('Activity')}{arrow('name')}</button></th>
            <th class="r" aria-sort={aria('distance')}><button onclick={() => by('distance')}>{t('Distance')}{arrow('distance')}</button></th>
            <th class="r extra" aria-sort={aria('time')}><button onclick={() => by('time')}>{t('Time')}{arrow('time')}</button></th>
            <th class="r extra" aria-sort={aria('pace')}><button onclick={() => by('pace')}>{t('Pace')}{arrow('pace')}</button></th>
            <th class="r extra" aria-sort={aria('hr')}><button onclick={() => by('hr')}>{t('Heart rate')}{arrow('hr')}</button></th>
          </tr>
        </thead>
        <tbody>
          {#each rows as a (a.activity_id)}
            <tr onclick={() => open(a.activity_id)}>
              <td class="nowrap">{day(a.start_time_local)}</td>
              <td class="name"><a href="/activities/{encodeURIComponent(a.activity_id)}">{a.name?.trim() || t(sportLabel(a.sport))}</a><span class="sub">{t(sportLabel(a.sport))}{#if paceOrSpeed(a)}<span class="phone">{` · ${paceOrSpeed(a)}`}</span>{/if}</span></td>
              <td class="r">{a.distance_m ? km(a.distance_m, t.locale) : '–'}</td>
              <td class="r extra">{hms(a.duration_s)}</td>
              <td class="r extra">{paceOrSpeed(a) ?? '–'}</td>
              <td class="r extra">{a.avg_hr ?? '–'}</td>
            </tr>
          {/each}
        </tbody>
        <tfoot>
          <tr>
            <td>{t('Total')}</td>
            <td>{t.n(data.total.n, '{n} activity', '{n} activities')}</td>
            <td class="r">{km(data.total.distance_m, t.locale)}</td>
            <td class="r extra">{hms(data.total.duration_s)}</td>
            <td></td>
            <td class="extra"></td>
          </tr>
        </tfoot>
      </table>
    </div>
    {#if data.pages > 1}
      <nav class="pages" aria-label={t('Pages')}>
        {#if data.page > 0}<a class="btn btn-sm" href="?kind={data.kind}&page={data.page - 1}">{t('Newer')}</a>{/if}
        <span class="muted">{data.page + 1} / {data.pages}</span>
        {#if data.page + 1 < data.pages}<a class="btn btn-sm" href="?kind={data.kind}&page={data.page + 1}">{t('Older')}</a>{/if}
      </nav>
    {/if}
  </section>
{/if}

<style>
  .top {
    margin-bottom: var(--gap, 20px);
  }
  .run {
    display: grid;
    gap: var(--space-1);
  }
  .label {
    margin: 0;
    color: var(--ink-2);
    font-size: var(--text-md);
  }
  .value {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--space-3);
    margin: 0;
    font-size: var(--text-figure);
    font-weight: 500;
    letter-spacing: -0.045em;
    line-height: 1.1;
  }
  .value small {
    font-size: var(--text-lg);
    color: var(--ink-2);
    letter-spacing: -0.02em;
  }
  .change {
    display: inline-flex;
    align-items: center;
    height: 22px;
    padding: 0 6px;
    border-radius: var(--radius-xs);
    background: var(--surface-2);
    color: var(--ink-2);
    font-size: var(--text-xs);
    letter-spacing: 0;
  }
  .change.up {
    background: var(--good-tint);
    color: var(--good-ink);
  }
  .change.down {
    background: var(--critical-tint);
    color: var(--critical-ink);
  }
  .line {
    margin: 0;
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  .bars {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 6px;
    align-items: end;
    height: 96px;
    margin-top: var(--space-4);
  }
  .bar {
    height: 100%;
    display: flex;
    align-items: end;
  }
  .fill {
    width: 100%;
    border-radius: 3px 3px 0 0;
    background: var(--accent-tint);
  }
  .fill.now {
    background: var(--accent);
  }
  .axis {
    display: flex;
    justify-content: space-between;
    color: var(--ink-2);
    font-size: var(--text-xs);
  }
  .scroll {
    overflow-x: auto;
  }
  .table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-md);
  }
  .table th {
    text-align: left;
    font-weight: 500;
    color: var(--ink-2);
    font-size: var(--text-sm);
    padding: 0 var(--space-3) var(--space-2);
    border-bottom: 1px solid var(--sep);
    white-space: nowrap;
  }
  .table th[aria-sort] {
    color: var(--ink);
  }
  .table th button {
    all: unset;
    cursor: pointer;
    min-height: 32px;
  }
  .table th button:focus-visible {
    outline: 2px solid var(--accent);
  }
  .table td {
    padding: 10px var(--space-3);
    border-bottom: 1px solid var(--sep);
    white-space: nowrap;
  }
  .table :is(th, td):first-child {
    padding-left: 0;
  }
  .table :is(th, td):last-child {
    padding-right: 0;
  }
  .table td.name {
    white-space: normal;
  }
  .table td.name a {
    color: var(--ink);
    text-decoration: none;
    font-weight: 500;
  }
  .sub {
    display: block;
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  .r {
    text-align: right !important;
    font-variant-numeric: tabular-nums;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover td {
    background: var(--page);
  }
  tfoot td {
    font-weight: 500;
    border-bottom: 0;
  }
  .pages {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-3);
    margin-top: var(--space-4);
  }
  .phone {
    display: none;
  }
  @media (max-width: 600px) {
    .extra {
      display: none;
    }
    .phone {
      display: inline;
    }
    .table td,
    .table th {
      padding-left: 6px;
      padding-right: 6px;
    }
  }
</style>
