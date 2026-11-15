<script lang="ts">
  import { scaledTicks, type DataOf } from '#lib/kit/index.ts';
  import { countUp, EmptyState, LineChart, PageHead, saveOnChoose, Sparkline, todayIn, useT } from '#lib/ui/index.ts';
  import MetricIcon from '#lib/health/MetricIcon.svelte';
  import { hueOf } from '#lib/health/look.ts';
  import { formatValue, METRICS, specOf, type MetricSpec } from '#lib/health/metrics.ts';
  import { ago, daysBetween, deltaVsBaseline, readinessLevel, shortDay } from '#lib/health/stats.ts';

  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();

  const today = todayIn();

  /** The sync pill: green only for a recent good pass; a partial one is yellow, an old one red. */
  const SYNC_OLD_MS = 6 * 3600_000;
  const pill = $derived.by(() => {
    const r = data.sync.lastRun;
    if (!r) return null;
    const at = r.finished_at ?? r.started_at;
    const when = ago(at, undefined, t);
    if (r.status === 'running') return { tone: 'warning', text: t('Garmin syncing, started {when}', { when: ago(r.started_at, undefined, t) }) };
    if (r.status === 'failed') return { tone: 'critical', text: t('Garmin sync failed {when}', { when }) };
    if (Date.now() - new Date(at).getTime() > SYNC_OLD_MS) return { tone: 'critical', text: t('Last Garmin sync {when}', { when }) };
    if (r.status === 'partial') return { tone: 'warning', text: t('Garmin synced {when}, some data skipped', { when }) };
    return { tone: 'good', text: t('Garmin synced {when}', { when }) };
  });

  const hasData = $derived(data.latest.some((r) => r.value != null) || data.series.some((p) => p.value != null));
  const reading = (key: string) => data.latest.find((r) => r.key === key);
  const spec = $derived(specOf(data.metric)!);
  const fmt = (v: number | null) => formatValue(spec, v, t.locale);
  const tick = (v: number) => (spec.format === 'duration' ? `${+(v / 3600).toFixed(1)}h` : v.toLocaleString(t.locale));

  const readiness = $derived(reading('training_readiness'));
  const level = $derived(readinessLevel(readiness?.value ?? null));

  const stats = $derived.by(() => {
    const vals = data.series.map((p) => p.value).filter((v): v is number => v !== null);
    if (!vals.length) return null;
    return {
      avg: vals.reduce((a, b) => a + b, 0) / vals.length,
      min: Math.min(...vals),
      max: Math.max(...vals),
      n: vals.length
    };
  });


  function diffText(s: MetricSpec, diff: number): string {
    const sign = diff > 0 ? '+' : '−';
    const abs = Math.abs(diff);
    if (s.format === 'duration') {
      const m = Math.round(abs / 60);
      return `${sign}${m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`}`;
    }
    return `${sign}${Math.round(abs).toLocaleString(t.locale)}`;
  }
  const asOf = (day: string | null | undefined) =>
    !day ? t('no recent data') : daysBetween(day, today) > 1 ? t('as of {day}', { day: shortDay(day, false, t.locale) }) : '';
</script>


{#snippet delta(s: MetricSpec, key: string)}
  {@const d = deltaVsBaseline(s, data.trends[key] ?? [])}
  {#if d}
    <span class="delta {d.tone}">
      <span aria-hidden="true">{d.tone === 'flat' ? '→' : d.diff > 0 ? '↑' : '↓'}</span>
      {d.tone === 'flat' ? t('steady') : diffText(s, d.diff)}
      <span class="vs">{t('vs 7-day avg')}</span>
    </span>
  {/if}
{/snippet}

<PageHead title={t('Health')} views={[{ href: '/health', label: t('Overview') }, { href: '/health/profile', label: t('Garmin profile') }]}>
  {#snippet actions()}
    {#if pill}<a class="sync status {pill.tone}" href="/settings/connections">{pill.text}</a>{:else if !data.latest.length}<a class="sync status" href="/settings/connections">{t('Garmin not synced yet')}</a>{/if}
  {/snippet}
</PageHead>

{#if hasData}
<section class="overview" aria-label={t('Latest readings')}>
  <div
    class="card hero rise"
    class:current={data.metric === 'training_readiness'}
    style:--series={hueOf('training_readiness')}
  >
    <a class="eyebrow stretch" data-sveltekit-reset="false" data-sveltekit-replacestate href="?metric=training_readiness&days={data.days}" aria-current={data.metric === 'training_readiness' ? 'true' : undefined}>{t('Training readiness')}</a>
    <div class="heroline">
      <strong class="figure heronum" use:countUp={readiness?.value ?? null}>{readiness?.value == null ? '–' : Math.round(readiness.value)}</strong>
      {#if level}<span class="status {level.tone} level">{t(level.label)}</span>{/if}
    </div>
    {@render delta(specOf('training_readiness')!, 'training_readiness')}
    <Sparkline values={(data.trends['training_readiness'] ?? []).map((p) => p.value)} height={48} />
    <span class="meta">{t('Last 14 days')} {asOf(readiness?.day) ? `· ${asOf(readiness?.day)}` : ''}</span>
  </div>

  <div class="tiles">
    {#each data.tiles as key, i}
      {@const s = specOf(key)!}
      {@const r = reading(key)}
      <a
        class="card tile rise"
        data-sveltekit-reset="false"
        data-sveltekit-replacestate
        href="?metric={key}&days={data.days}"
        aria-current={key === data.metric ? 'true' : undefined}
        style:--i={i + 1}
        style:--series={hueOf(key)}
      >
        <span class="tilehead"><MetricIcon metric={key} size={26} /><span class="eyebrow">{t(s.label)}</span></span>
        <strong class="value">{formatValue(s, r?.value ?? null, t.locale)}</strong>
        {@render delta(s, key)}
        <Sparkline values={(data.trends[key] ?? []).map((p) => p.value)} />
        {#if asOf(r?.day)}<span class="meta">{asOf(r?.day)}</span>{/if}
      </a>
    {/each}
  </div>
</section>

<section class="card trend rise" style:--i="7" style:--series={hueOf(data.metric)} aria-labelledby="trend-title">
  <div class="toolbar">
    <form method="GET" use:saveOnChoose data-sveltekit-reset="false" data-sveltekit-replacestate>
      <label>
        <span class="sr">{t('Metric')}</span>
        <select name="metric">
          {#each METRICS as m}
            <option value={m.key} selected={m.key === data.metric}>{t(m.label)}</option>
          {/each}
        </select>
      </label>
      <input type="hidden" name="days" value={data.days} />
      <noscript><button class="btn">{t('Show')}</button></noscript>
    </form>
    <nav class="segmented" aria-label={t('Range')}>
      {#each data.ranges as r}
        <a data-sveltekit-reset="false" data-sveltekit-replacestate href="?metric={data.metric}&days={r}" aria-current={r === data.days ? 'true' : undefined}>{r === 365 ? t('1 y') : t('{n} d', { n: r })}</a>
      {/each}
    </nav>
  </div>

  <div class="trendhead">
    <h2 id="trend-title"><MetricIcon metric={data.metric} size={30} />{t(spec.label)}<span class="muted">· {data.days === 365 ? t('last year') : t('last {n} days', { n: data.days })}</span></h2>
    {#if stats}
      <dl class="summary">
        <div><dt>{t('Average')}</dt><dd>{fmt(stats.avg)}</dd></div>
        <div><dt>{t('Low')}</dt><dd>{fmt(stats.min)}</dd></div>
        <div><dt>{t('High')}</dt><dd>{fmt(stats.max)}</dd></div>
        <div><dt>{t('Days with data')}</dt><dd>{stats.n}/{data.series.length}</dd></div>
      </dl>
    {/if}
  </div>

  {#key `${data.metric}-${data.days}`}
    <LineChart
      labels={data.series.map((p) => p.day)}
      series={[{ label: t(spec.label), values: data.series.map((p) => p.value) }]}
      format={fmt}
      {tick}
      label={t(spec.label)}
      column={t('Day')}
      xLabel={(day, long) => shortDay(day, long, t.locale)}
      ticks={spec.format === 'duration' ? (lo, hi) => scaledTicks(lo, hi, 3600) : undefined}
      height={260}
      pad={{ left: 44, right: 56 }}
    />
  {/key}
</section>
{:else}
  <section class="card">
    <EmptyState title={t('No health data yet')}>
      <p>{t('Connect Garmin and your sleep, HRV and readiness come in by themselves.')}</p>
      <a class="btn-primary" href="/settings/connections">{t('Connect Garmin')}</a>
    </EmptyState>
  </section>
{/if}


{#if hasData && (!data.sync.connected || data.sync.lastRun?.error)}
  <section class="card notice" aria-labelledby="sync-title">
    <h2 id="sync-title">{t('Garmin sync')}</h2>
    {#if !data.sync.connected}
      <p>{t('Not connected yet.')} <a href="/settings/connections">{t('Connect Garmin in Settings')}</a>.</p>
    {/if}
    {#if data.sync.lastRun?.error}
      <p class="status critical">{data.sync.lastRun.error} · <a href="/settings/connections">{t('Sync settings')}</a></p>
    {/if}
  </section>
{/if}

<style>
  .sync {
    color: var(--ink-2);
    text-decoration: none;
  }
  @media (hover: hover) {
    .sync:hover {
      color: var(--ink);
    }
  }

  /* Overview: one hero figure, then a row of stat tiles. */
  .overview {
    display: grid;
    grid-template-columns: minmax(260px, 1fr) 3fr;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-3);
  }
  .hero,
  .tile {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-4);
    color: var(--ink);
    text-decoration: none;
    transition:
      border-color 120ms,
      transform 200ms cubic-bezier(0.16, 1, 0.3, 1),
      box-shadow 200ms;
  }
  @media (prefers-reduced-motion: no-preference) {
    @media (hover: hover) {
      .hero:hover,
      .tile:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.07);
      }
    }
  }
  .hero {
    padding: var(--space-5);
    gap: var(--space-2);
  }
  .pipline {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin: var(--space-2) 0 var(--space-1);
  }
  .hero {
    position: relative;
  }
  .stretch {
    color: inherit;
    text-decoration: none;
  }
  .stretch::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .stretch:focus-visible {
    outline: none;
  }
  .stretch:focus-visible::after {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .pipwrap {
    position: relative;
    z-index: 1;
    flex: none;
    margin-left: -6px;
  }
  .bubble {
    position: relative;
    flex: 1;
    margin: 0;
    padding: 8px 12px;
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--brand) 12%, var(--surface));
    font-size: var(--text-md);
    color: var(--ink);
  }
  .bubble::before {
    content: '';
    position: absolute;
    left: -5px;
    top: calc(50% - 6px);
    width: 12px;
    height: 12px;
    transform: rotate(45deg);
    background: inherit;
    border-radius: 2px;
  }
  .tilehead {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-1);
  }
  .tile .value + :global(*) {
    margin-bottom: var(--space-2);
  }
  @media (hover: hover) {
    .hero:hover,
    .tile:hover {
      border-color: var(--axis);
    }
  }
  .hero.current,
  .tile[aria-current='true'] {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .heroline {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
  }
  .heronum {
    font-size: 4rem;
  }
  .level {
    font-size: var(--text-base);
    font-weight: var(--weight-bold);
  }
  .value {
    font-family: var(--font-rounded);
    font-size: var(--text-xl);
    line-height: 1.15;
    font-weight: var(--weight-heavy);
    letter-spacing: -0.02em;
  }
  .delta {
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    color: var(--ink-2);
  }
  .delta.good {
    color: var(--good-ink);
  }
  .delta.bad {
    color: var(--critical);
  }
  .delta .vs {
    font-weight: var(--weight-regular);
    color: var(--ink-3);
  }
  .meta {
    font-size: var(--text-xs);
    color: var(--ink-3);
  }
  .hero :global(.spark),
  .tile :global(.spark) {
    margin-top: auto;
  }

  /* Trend */
  .trend {
    margin-bottom: var(--space-3);
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-5);
  }
  .toolbar form {
    margin: 0;
  }
  .trendhead {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3) var(--space-5);
    margin-bottom: var(--space-4);
  }
  .trendhead h2 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-lg);
  }
  .trendhead h2 .muted {
    font-weight: var(--weight-regular);
  }
  .summary {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-5);
    margin: 0;
  }
  .summary dt {
    font-size: var(--text-xs);
    color: var(--ink-3);
  }
  .summary dd {
    margin: 0;
    font-weight: var(--weight-bold);
    font-variant-numeric: tabular-nums;
  }

  /* Activities */
  section > h2 {
    margin-bottom: var(--space-4);
  }
  .tablewrap {
    overflow-x: auto;
    margin: 0 calc(-1 * var(--space-5));
    padding: 0 var(--space-5);
  }
  .r {
    text-align: right;
  }
  .name {
    font-weight: var(--weight-bold);
    color: var(--ink);
    text-decoration: none;
  }
  @media (hover: hover) {
  }
  .sport {
    display: block;
    font-weight: var(--weight-regular);
    font-size: var(--text-xs);
    color: var(--ink-3);
  }
  .loadcol {
    width: 180px;
  }
  .loadcell {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .load {
    flex: 1;
    height: 8px;
    min-width: 60px;
  }
  .bar {
    display: block;
    height: 100%;
    border-radius: 0 4px 4px 0;
    background: var(--hue-orange);
    transform-origin: left;
  }
  @media (prefers-reduced-motion: no-preference) {
    .bar {
      animation: grow 700ms cubic-bezier(0.16, 1, 0.3, 1) 500ms both;
    }
  }
  @keyframes grow {
    from {
      transform: scaleX(0);
    }
  }
  @media (hover: hover) {
  }
  .loadnum {
    min-width: 2.5ch;
    text-align: right;
    font-weight: var(--weight-bold);
  }

  .notice {
    margin-top: var(--space-3);
  }
  .notice p {
    margin: 0;
  }

  @media (max-width: 760px) {
    .overview {
      grid-template-columns: 1fr;
    }
    .tiles {
      grid-template-columns: repeat(2, 1fr);
    }
    .heronum {
      font-size: var(--text-figure);
    }
  }
</style>
