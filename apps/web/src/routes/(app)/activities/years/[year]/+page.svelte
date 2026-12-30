<script lang="ts">
  /**
   * One year of running on one page. The big number is the distance; then the text to paste ("In a nutshell"),
   * the records, the firsts, the streak of weeks, the gym and health, and the distance so far against the year
   * before. On a computer the first and the last card span the three columns.
   */
  import type { DataOf } from '#lib/kit/index.ts';
  import { Icon, LineChart, PageHead, useT } from '#lib/ui/index.ts';
  import { clock, dayLong, FIRST_LABELS } from '#lib/health/years.ts';
  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();
  const nf = (n: number, d = 1) => n.toLocaleString(t.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  const km = (m: number) => nf(m / 1000);
  const monthNames = $derived(Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i, 15))));
  const shortM = (i: number) => monthNames[i].toLocaleDateString(t.locale, { month: 'short', timeZone: 'UTC' }).replace('.', '');
  const longM = (i: number) => monthNames[i].toLocaleDateString(t.locale, { month: 'long', timeZone: 'UTC' });
  const max = $derived(Math.max(1, ...data.months));
  const best = $derived(data.months.indexOf(Math.max(...data.months)));
  const NAMES = $derived({ '5k': '5 km', '10k': '10 km', half: t('Half marathon'), longest: t('Longest run') } as Record<string, string>);

  // Copy the nutshell; where the clipboard is refused, the text is selected for a manual copy.
  let copied = $state<'' | 'ok' | 'fail'>('');
  let well = $state<HTMLElement>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(data.nutshell);
      copied = 'ok';
    } catch {
      copied = 'fail';
      const r = document.createRange();
      if (well) r.selectNodeContents(well);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
    setTimeout(() => (copied = ''), 2000);
  }

  const cum = (m: number[]) => {
    let a = 0;
    return m.map((v) => +(a += v / 1000).toFixed(1));
  };
  const upTo = $derived(data.year === data.current ? new Date().getMonth() + 1 : 12);
  const series = $derived([
    { label: String(data.year), hue: 'violet', values: cum(data.months).map((v, i) => (i < upTo ? v : null)) },
    ...(data.prevMonths ? [{ label: String(data.year - 1), hue: 'blue', values: cum(data.prevMonths) }] : [])
  ]);
  const g = $derived(data.gym);
  const h = $derived(data.health);
  const rhrDelta = $derived(h.rhr ? Math.round(h.rhr.last - h.rhr.first) : 0);
  const wDelta = $derived(h.weight ? h.weight.last - h.weight.first : 0);
  const sleepText = (s: number) => t('{h} h {m} min', { h: Math.floor(s / 3600), m: String(Math.round((s % 3600) / 60)).padStart(2, '0') });
</script>

<PageHead title={t('{year} in review', { year: data.year })} back={{ href: '/activities/years', label: t('Activities') }} />

<div class="yr">
  <section class="card hero">
    <p class="label">{t('You ran')}</p>
    <p class="value">
      {km(data.distanceM)} <small>km</small>
      {#if data.change != null}<span class="change" class:up={data.change > 0}>{data.change > 0 ? '+' : data.change < 0 ? '−' : ''}{Math.abs(data.change)}% {t('on {year}', { year: data.year - 1 })}</span>{/if}
    </p>
    <p class="line">{t.n(data.runs, '{n} run', '{n} runs')} · {t('{n} h', { n: Math.round(data.seconds / 3600).toLocaleString(t.locale) })}</p>
    <div class="bars" role="img" aria-label={t('Kilometres each month')}>
      {#each data.months as m, i (i)}<span class="bar" class:top={i === best && m > 0} style:--h="{Math.max(m ? 4 : 0, (m / max) * 100)}%" title="{longM(i)}: {km(m)} km"></span>{/each}
    </div>
    <div class="axis">
      {#each data.months as _, i (i)}<span><b class="desk">{shortM(i)}</b><b class="phone">{shortM(i).slice(0, 1).toLocaleUpperCase(t.locale)}</b></span>{/each}
    </div>
    {#if data.months[best] > 0}<p class="line">{t('Strongest month: {month}, {km} km', { month: longM(best), km: km(data.months[best]) })}</p>{/if}
  </section>

  <section class="card">
    <div class="head">
      <h2>{t('In a nutshell')}</h2>
      <button type="button" class="btn btn-sm" onclick={copy}>{copied === 'ok' ? t('Copied') : copied === 'fail' ? t('Select and copy') : t('Copy')}</button>
    </div>
    <pre class="well nut" bind:this={well}>{data.nutshell}</pre>
  </section>

  <section class="card">
    <h2>{t('Records of the year')}</h2>
    <dl class="rows">
      {#each data.records as r (r.key)}
        <div>
          <dt>{NAMES[r.key]}{#if r.pb}<span class="pb">{t('Personal best')}</span>{/if}</dt>
          <dd>{r.value == null ? '–' : r.key === 'longest' ? `${km(r.value)} km` : clock(r.value)}</dd>
        </div>
      {/each}
    </dl>
  </section>

  {#if data.firsts.length}
    <section class="card">
      <h2>{t('Firsts')}</h2>
      <dl class="rows">
        {#each data.firsts as f (f.kind)}<div><dt>{t(FIRST_LABELS[f.kind])}</dt><dd class="soft">{dayLong(f.day, t.locale)}</dd></div>{/each}
      </dl>
    </section>
  {/if}

  <section class="card">
    <h2>{t('Longest streak of weeks with a run')}</h2>
    <p class="stat">{t.n(data.streak, '{n} week', '{n} weeks')}</p>
    <div class="weeks" role="img" aria-label={t('Weeks of the year, those with a run marked')}>
      {#each data.weeks as w, i (i)}<span class:on={w}></span>{/each}
    </div>
  </section>

  {#if g.workouts}
    <section class="card">
      <h2>{t('Gym')}</h2>
      <dl class="rows">
        <div><dt>{t('Workouts')}</dt><dd>{g.workouts}</dd></div>
        {#if g.top}<div><dt>{t('Most often')}</dt><dd>{t.n(g.top.times, '{name}, {n} time', '{name}, {n} times', { name: t(g.top.name) })}</dd></div>{/if}
        {#if g.heaviest}<div><dt>{t('Heaviest set')}</dt><dd>{g.heaviest.reps} × {nf(g.heaviest.kg, g.heaviest.kg % 1 ? 1 : 0)} kg, {t(g.heaviest.name).toLocaleLowerCase(t.locale)}</dd></div>{/if}
      </dl>
    </section>
  {/if}

  {#if h.rhr || h.sleepS || h.weight}
    <section class="card">
      <h2>{t('Health')}</h2>
      <dl class="rows">
        {#if h.rhr}
          <div>
            <dt>{t('Resting heart rate, {month}', { month: longM(h.rhr.lastMonth) })}</dt>
            <dd>{Math.round(h.rhr.last)} {t('bpm')}{#if rhrDelta && h.rhr.lastMonth > 0}<span class="change" class:up={rhrDelta < 0}>{rhrDelta > 0 ? '+' : '−'}{Math.abs(rhrDelta)} {t('since January')}</span>{/if}</dd>
          </div>
        {/if}
        {#if h.sleepS}<div><dt>{t('Average sleep')}</dt><dd>{sleepText(h.sleepS)}</dd></div>{/if}
        {#if h.weight}
          <div>
            <dt>{t('Weight')}</dt>
            <dd>{nf(h.weight.last)} kg{#if Math.abs(wDelta) >= 0.1}<span class="change">{wDelta > 0 ? '+' : '−'}{nf(Math.abs(wDelta))} kg {t('since January')}</span>{/if}</dd>
          </div>
        {/if}
      </dl>
    </section>
  {/if}

  <section class="card wide">
    <h2>{t('Distance so far')}</h2>
    <LineChart
      labels={monthNames.map((_, i) => String(i))}
      {series}
      format={(v) => (v == null ? '–' : `${nf(v)} km`)}
      tick={(v) => nf(v, 0)}
      xLabel={(x, long) => (long ? longM(+x) : shortM(+x))}
      label={t('Distance so far')}
      column={t('Month')}
      floor={0}
      height={220}
      pad={{ left: 52, right: 92 }}
      step={1} />
  </section>
</div>

<style>
  .yr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--gap, 20px);
    align-items: start;
  }
  .hero,
  .wide {
    grid-column: 1 / -1;
  }
  .card {
    margin: 0;
  }
  h2 {
    margin: 0 0 var(--space-3);
    font-size: var(--text-lg);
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
    font-variant-numeric: tabular-nums;
  }
  .value small {
    font-size: var(--text-lg);
    color: var(--ink-2);
    letter-spacing: -0.02em;
    margin-left: -6px;
  }
  .change {
    display: inline-flex;
    align-items: center;
    height: 22px;
    margin-left: var(--space-2);
    padding: 0 6px;
    border-radius: var(--radius-xs);
    background: var(--surface-2);
    color: var(--ink-2);
    font-size: var(--text-xs);
    font-weight: 500;
    letter-spacing: 0;
    white-space: nowrap;
  }
  .change.up {
    background: var(--good-tint);
    color: var(--good-ink);
  }
  .line {
    margin: var(--space-1) 0 0;
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  .bars {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 6px;
    align-items: end;
    height: 110px;
    margin-top: var(--space-4);
  }
  .bar {
    height: var(--h);
    border-radius: 3px 3px 0 0;
    background: var(--accent-tint);
  }
  .bar.top {
    background: var(--accent);
  }
  .axis {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 6px;
    margin-top: 4px;
    color: var(--ink-2);
    font-size: var(--text-xs);
    text-align: center;
  }
  .axis b {
    font-weight: 400;
  }
  .axis .phone {
    display: none;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .head h2 {
    margin: 0;
  }
  .nut {
    margin: 0;
    font: inherit;
    font-size: var(--text-md);
    line-height: 1.55;
    white-space: pre-wrap;
    user-select: text;
  }
  .rows {
    display: grid;
    margin: 0;
  }
  .rows > div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    padding: 10px 0;
    border-top: 1px solid var(--sep);
  }
  .rows > div:first-child {
    border-top: 0;
    padding-top: 0;
  }
  .rows dt {
    color: var(--ink-2);
    font-size: var(--text-md);
  }
  .rows dd {
    margin: 0;
    font-weight: 500;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .rows dd.soft {
    font-weight: 400;
    color: var(--ink-2);
  }
  .pb {
    display: inline-flex;
    margin-left: var(--space-2);
    padding: 0 6px;
    border-radius: var(--radius-xs);
    background: var(--good-tint);
    color: var(--good-ink);
    font-size: var(--text-xs);
    font-weight: 500;
  }
  .stat {
    margin: 0 0 var(--space-3);
    font-size: var(--text-xl);
    font-weight: 500;
  }
  .weeks {
    display: grid;
    grid-template-columns: repeat(13, 1fr);
    gap: 4px;
  }
  .weeks span {
    aspect-ratio: 1;
    border-radius: 3px;
    background: var(--surface-2);
  }
  .weeks span.on {
    background: var(--accent);
  }
  @media (max-width: 960px) {
    .yr {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (max-width: 600px) {
    .axis .desk {
      display: none;
    }
    .axis .phone {
      display: inline;
    }
  }
</style>
