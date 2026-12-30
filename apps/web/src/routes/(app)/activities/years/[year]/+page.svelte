<script lang="ts">
  /**
   * One year on one page, for the kind of training chosen at the top (it drives every card): the big number and
   * the months, the year in numbers, every day of the year, week by week, then for running the text to paste,
   * the records and the firsts; the streak, the gym, health and the distance so far against the year before.
   */
  import type { DataOf } from '#lib/kit/index.ts';
  import { LineChart, PageHead, useT } from '#lib/ui/index.ts';
  import { BY_DISTANCE, CATEGORY_LABELS, clock, dayLong, EFFORT_LABELS, FIRST_LABELS, type EffortKey } from '#lib/health/years.ts';
  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();
  const nf = (n: number, d = 1) => n.toLocaleString(t.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  const km = (m: number, d = 1) => nf(m / 1000, d);
  const hours = (s: number) => t('{n} h', { n: Math.round(s / 3600).toLocaleString(t.locale) });
  const hm = (s: number) => t('{h} h {m} min', { h: Math.floor(s / 3600), m: String(Math.round((s % 3600) / 60)).padStart(2, '0') });
  const monthDate = (i: number) => new Date(Date.UTC(2026, i, 15));
  const shortM = (i: number) => monthDate(i).toLocaleDateString(t.locale, { month: 'short', timeZone: 'UTC' }).replace('.', '');
  const longM = (i: number) => monthDate(i).toLocaleDateString(t.locale, { month: 'long', timeZone: 'UTC' });
  const byDistance = $derived(BY_DISTANCE.includes(data.category));
  const strength = $derived(data.category === 'strength');

  // the big number and the months: distance, else workouts (strength), else hours (everything, other)
  const monthValue = (m: { distanceM: number; seconds: number; count: number }) => (byDistance ? m.distanceM / 1000 : strength ? m.count : m.seconds / 3600);
  const months = $derived(data.months.map(monthValue));
  const max = $derived(Math.max(1e-9, ...months));
  const best = $derived(months.indexOf(Math.max(...months)));
  const monthText = (v: number) => (byDistance ? `${nf(v)} km` : strength ? t.n(Math.round(v), '{n} workout', '{n} workouts') : `${nf(v)} h`);

  // week by week: distance, time or elevation; or month by month
  let measure = $state<'distance' | 'time' | 'elevation'>('distance');
  let period = $state<'week' | 'month'>('week');
  const shown = $derived(byDistance ? measure : 'time');
  const pick = (x: { distanceM: number; seconds: number; elevationM: number }) =>
    shown === 'distance' ? x.distanceM / 1000 : shown === 'time' ? x.seconds / 3600 : x.elevationM;
  const bars = $derived(
    period === 'week'
      ? data.weeks.map((w) => ({ key: w.week, v: pick(w), label: dayLong(w.monday, t.locale) }))
      : data.months.map((m, i) => ({ key: String(i), v: pick(m), label: longM(i) }))
  );
  const barMax = $derived(Math.max(1e-9, ...bars.map((b) => b.v)));
  const unit = (v: number) => (shown === 'distance' ? `${nf(v)} km` : shown === 'time' ? `${nf(v)} h` : `${Math.round(v)} m`);
  // a week belongs to the month of its Thursday
  const weekMonth = (monday: string) => new Date(Date.parse(`${monday}T12:00:00Z`) + 3 * 86_400_000).getUTCMonth();
  const withYear = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  // every day of the year, a column a week (Monday first)
  const grid = $derived.by(() => {
    const y = data.year;
    const first = Date.UTC(y, 0, 1);
    const start = first - ((new Date(first).getUTCDay() + 6) % 7) * 86_400_000;
    const end = Date.UTC(y, 11, 31);
    const cols: { day: string; min: number; inYear: boolean }[][] = [];
    for (let d = start; d <= end; d += 7 * 86_400_000) {
      const col = [];
      for (let k = 0; k < 7; k++) {
        const ms = d + k * 86_400_000;
        const day = new Date(ms).toISOString().slice(0, 10);
        col.push({ day, min: data.days[day] ?? 0, inYear: ms >= first && ms <= end });
      }
      cols.push(col);
    }
    return cols;
  });
  // on a phone the grid scrolls: it opens at the end of the year, the recent weeks
  let daysWrap = $state<HTMLElement>();
  // the squares grow to fill the card, from 8 to 16 px; below that the grid scrolls
  let wrapW = $state(0);
  const cell = $derived(wrapW ? Math.max(8, Math.min(16, Math.floor((wrapW - 28) / grid.length) - 3)) : 12);
  $effect(() => {
    if (daysWrap && cell) daysWrap.scrollLeft = daysWrap.scrollWidth;
  });
  const level = (min: number) => (min <= 0 ? 0 : min < 30 ? 1 : min < 60 ? 2 : min < 90 ? 3 : 4);
  const weekday = (k: number) => new Date(Date.UTC(2026, 0, 5 + k)).toLocaleDateString(t.locale, { weekday: 'short', timeZone: 'UTC' });
  const activeDays = $derived(Object.values(data.days).filter((m) => m > 0).length);

  // copy the text to paste; where the clipboard is refused, the text is selected
  let copied = $state<'' | 'ok' | 'fail'>('');
  let well = $state<HTMLElement>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(data.nutshell ?? '');
      copied = 'ok';
    } catch {
      copied = 'fail';
      const r = document.createRange();
      if (well) r.selectNodeContents(well);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(r);
    }
    setTimeout(() => (copied = ''), 2000);
  }

  const cum = (vals: number[]) => {
    let a = 0;
    return vals.map((v) => +(a += v).toFixed(1));
  };
  const upTo = $derived(data.year === data.current ? new Date().getMonth() + 1 : 12);
  const cumOf = (m: { distanceM: number; seconds: number }[]) => cum(m.map((x) => (byDistance ? x.distanceM / 1000 : x.seconds / 3600)));
  const series = $derived([
    { label: String(data.year), hue: 'violet', values: cumOf(data.months).map((v, i) => (i < upTo ? v : null)) },
    ...(data.prevMonths ? [{ label: String(data.year - 1), hue: 'blue', values: cumOf(data.prevMonths) }] : [])
  ]);
  const g = $derived(data.gym);
  const h = $derived(data.health);
  const rhrDelta = $derived(h?.rhr ? Math.round(h.rhr.last - h.rhr.first) : 0);
  const wDelta = $derived(h?.weight ? h.weight.last - h.weight.first : 0);
  const recordName = (k: string) => (k === 'longest' ? t('Longest run') : t(EFFORT_LABELS[k as EffortKey]));
</script>

<PageHead title={t('{year} in review', { year: data.year })} back={{ href: '/activities/years', label: t('Activities') }} />

<nav class="segmented cats" aria-label={t('Kind of training')}>
  {#each data.cats as c (c.category)}
    <a href="?cat={c.category}" data-sveltekit-noscroll data-sveltekit-replacestate aria-current={c.category === data.category ? 'page' : undefined}>{t(CATEGORY_LABELS[c.category])}</a>
  {/each}
</nav>

<div class="yr">
  <section class="card hero">
    <p class="label">{byDistance ? t('Distance') : strength ? t('Workouts') : t('Time')}</p>
    <p class="value">
      {#if byDistance}{km(data.totals.distanceM)} <small>km</small>{:else if strength}{data.totals.count}{:else}{Math.round(data.totals.seconds / 3600).toLocaleString(t.locale)} <small>h</small>{/if}
      {#if data.change != null}<span class="change" class:up={data.change > 0}>{data.change > 0 ? '+' : data.change < 0 ? '−' : ''}{Math.abs(data.change)}% {t('on {year}', { year: data.year - 1 })}</span>{/if}
    </p>
    <p class="line">{t.n(data.totals.count, '{n} activity', '{n} activities')} · {hours(data.totals.seconds)}</p>
    <div class="bars" role="img" aria-label={t('Each month')}>
      {#each months as m, i (i)}<span class="bar" class:top={i === best && m > 0} style:--h="{Math.max(m ? 4 : 0, (m / max) * 100)}%" title="{longM(i)}: {monthText(m)}"></span>{/each}
    </div>
    <div class="axis">
      {#each months as _, i (i)}<span><b class="desk">{shortM(i)}</b><b class="phone">{shortM(i).slice(0, 1).toLocaleUpperCase(t.locale)}</b></span>{/each}
    </div>
    {#if months[best] > 0}<p class="line">{t('Strongest month: {month}, {value}', { month: longM(best), value: monthText(months[best]) })}</p>{/if}
  </section>

  <section class="card">
    <h2>{t('The year in numbers')}</h2>
    <dl class="rows">
      <div><dt>{t('Activities')}</dt><dd>{data.totals.count.toLocaleString(t.locale)}</dd></div>
      {#if data.totals.distanceM > 0}<div><dt>{t('Distance')}</dt><dd>{km(data.totals.distanceM)} km</dd></div>{/if}
      <div><dt>{t('Time')}</dt><dd>{hm(data.totals.seconds)}</dd></div>
      {#if data.totals.elevationM > 0}<div><dt>{t('Elevation gain')}</dt><dd>{Math.round(data.totals.elevationM).toLocaleString(t.locale)} m</dd></div>{/if}
      <div><dt>{t('Days with training')}</dt><dd>{activeDays}</dd></div>
    </dl>
  </section>

  {#if data.nutshell}
    <section class="card">
      <div class="head">
        <h2>{t('In a nutshell')}</h2>
        <button type="button" class="btn btn-sm" onclick={copy}>{copied === 'ok' ? t('Copied') : copied === 'fail' ? t('Select and copy') : t('Copy')}</button>
      </div>
      <pre class="well nut" bind:this={well}>{data.nutshell}</pre>
    </section>
  {/if}

  <section class="card">
    <h2>{t('Longest streak of weeks with training')}</h2>
    <p class="stat">{t.n(data.streak.weeks, '{n} week', '{n} weeks')}</p>
    {#if data.streak.from && data.streak.to}<p class="line">{t('from {from} to {to}', { from: withYear(data.streak.from), to: withYear(data.streak.to) })}</p>{/if}
  </section>

  <div class="split" class:alone={!data.records.length}>
    <div class="stack">
      <section class="card">
        <h2>{t('Every day of the year')}</h2>
        <div class="days-wrap" bind:this={daysWrap} bind:clientWidth={wrapW} style:--c="{cell}px">
          <div class="days" role="img" aria-label={t('{n} days with training', { n: activeDays })}>
            <div class="wd">{#each [0, 2, 4] as k (k)}<span style:grid-row={k + 2}>{weekday(k)}</span>{/each}</div>
            {#each grid as col, ci (ci)}
              <div class="col">
                <span class="ml">{#if col.some((c) => c.inYear && c.day.endsWith('-01') ) || ci === 0}{shortM(Number((col.find((c) => c.inYear && c.day.endsWith('-01')) ?? col.find((c) => c.inYear) ?? col[0]).day.slice(5, 7)) - 1)}{/if}</span>
                {#each col as c (c.day)}<span class="d l{c.inYear ? level(c.min) : 'x'}" title={c.inYear ? `${dayLong(c.day, t.locale)}: ${c.min} min` : undefined}></span>{/each}
              </div>
            {/each}
          </div>
        </div>
        <div class="legend"><span>{t('Less')}</span>{#each [0, 1, 2, 3, 4] as l (l)}<span class="d l{l}"></span>{/each}<span>{t('More')}</span></div>
      </section>

      <section class="card">
        <div class="head">
          <h2>{period === 'week' ? t('Week by week') : t('Month by month')}</h2>
          <div class="switches">
            {#if byDistance}
              <div class="segmented small" role="group" aria-label={t('What to show')}>
                <button type="button" aria-pressed={measure === 'distance'} onclick={() => (measure = 'distance')}>{t('Distance')}</button>
                <button type="button" aria-pressed={measure === 'time'} onclick={() => (measure = 'time')}>{t('Time')}</button>
                <button type="button" aria-pressed={measure === 'elevation'} onclick={() => (measure = 'elevation')}>{t('Elevation gain')}</button>
              </div>
            {/if}
            <div class="segmented small" role="group" aria-label={t('Period')}>
              <button type="button" aria-pressed={period === 'week'} onclick={() => (period = 'week')}>{t('Weekly')}</button>
              <button type="button" aria-pressed={period === 'month'} onclick={() => (period = 'month')}>{t('Monthly')}</button>
            </div>
          </div>
        </div>
        <div class="vol">
          <span class="ymax">{unit(barMax)}</span>
          <div class="vbars" class:monthly={period === 'month'}>
            {#each bars as b (b.key)}<span class="vb" style:--h="{Math.max(b.v ? 2 : 0, (b.v / barMax) * 100)}%" title="{b.label}: {unit(b.v)}"></span>{/each}
          </div>
        </div>
        <div class="vaxis" class:monthly={period === 'month'}>
          {#if period === 'month'}
            {#each data.months as _, i (i)}<span>{shortM(i)}</span>{/each}
          {:else}
            {#each data.weeks as w, i (w.week)}<span>{#if i === 0 || weekMonth(w.monday) !== weekMonth(data.weeks[i - 1].monday)}{shortM(weekMonth(w.monday))}{/if}</span>{/each}
          {/if}
        </div>
      </section>
    </div>
    {#if data.records.length}
      <section class="card efforts">
        <h2>{t('Best efforts of the year')}</h2>
        {#if data.pending}<p class="line">{t.n(data.pending, 'Working out the records: {n} run to go.', 'Working out the records: {n} runs to go.')}</p>{/if}
        <dl class="rows">
          {#each data.records.filter((r) => r.value != null) as r (r.key)}
            <div>
              <dt>{recordName(r.key)}{#if r.pb}<span class="pb">{t('Personal best')}</span>{/if}</dt>
              <dd><a href="/activities/{encodeURIComponent(r.activityId ?? '')}">{r.key === 'longest' ? `${km(r.value!)} km` : clock(r.value!)}</a></dd>
            </div>
          {/each}
        </dl>
      </section>
    {/if}
  </div>

  {#if data.firsts.length}
    <section class="card">
      <h2>{t('Firsts')}</h2>
      <dl class="rows">
        {#each data.firsts as f (f.kind)}<div><dt>{t(FIRST_LABELS[f.kind])}</dt><dd class="soft">{dayLong(f.day, t.locale)}</dd></div>{/each}
      </dl>
    </section>
  {/if}

  {#if g?.workouts}
    <section class="card">
      <h2>{t('Gym')}</h2>
      <dl class="rows">
        <div><dt>{t('Workouts')}</dt><dd>{g.workouts}</dd></div>
        {#if g.top}<div><dt>{t('Most often')}</dt><dd>{t.n(g.top.times, '{name}, {n} time', '{name}, {n} times', { name: t(g.top.name) })}</dd></div>{/if}
        {#if g.heaviest}<div><dt>{t('Heaviest set')}</dt><dd>{g.heaviest.reps} × {nf(g.heaviest.kg, g.heaviest.kg % 1 ? 1 : 0)} kg, {t(g.heaviest.name).toLocaleLowerCase(t.locale)}</dd></div>{/if}
      </dl>
    </section>
  {/if}

  {#if h && (h.rhr || h.sleepS || h.weight)}
    <section class="card">
      <h2>{t('Health')}</h2>
      <dl class="rows">
        {#if h.rhr}
          <div>
            <dt>{t('Resting heart rate, {month}', { month: longM(h.rhr.lastMonth) })}</dt>
            <dd>{Math.round(h.rhr.last)} {t('bpm')}{#if rhrDelta && h.rhr.lastMonth > 0}<span class="change" class:up={rhrDelta < 0}>{rhrDelta > 0 ? '+' : '−'}{Math.abs(rhrDelta)} {t('since January')}</span>{/if}</dd>
          </div>
        {/if}
        {#if h.sleepS}<div><dt>{t('Average sleep')}</dt><dd>{hm(h.sleepS)}</dd></div>{/if}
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
    <h2>{byDistance ? t('Distance so far') : t('Time so far')}</h2>
    <LineChart
      labels={months.map((_, i) => String(i))}
      {series}
      format={(v) => (v == null ? '–' : byDistance ? `${nf(v)} km` : `${nf(v)} h`)}
      tick={(v) => nf(v, 0)}
      xLabel={(x, long) => (long ? longM(+x) : shortM(+x))}
      label={byDistance ? t('Distance so far') : t('Time so far')}
      column={t('Month')}
      floor={0}
      height={220}
      pad={{ left: 52, right: 92 }}
      step={1} />
  </section>
</div>

<style>
  .cats {
    margin-bottom: var(--space-4);
  }
  .yr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--gap, 20px);
    align-items: start;
  }
  .hero,
  .wide,
  .split {
    grid-column: 1 / -1;
  }
  /* the day grid and the volume in three quarters, the best efforts beside them */
  .split {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 1fr);
    gap: var(--gap, 20px);
    align-items: start;
  }
  .split.alone {
    grid-template-columns: minmax(0, 1fr);
  }
  .stack {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap, 20px);
    min-width: 0;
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
    flex-wrap: wrap;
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
    padding: 9px 0;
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
  .rows dd a {
    color: var(--accent-ink);
    text-decoration: none;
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
  /* a narrow column: the personal best under the name, always */
  .efforts dt {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .efforts .pb {
    margin-left: 0;
  }
  .stat {
    margin: 0;
    font-size: var(--text-xl);
    font-weight: 500;
  }
  /* every day of the year */
  .days-wrap {
    overflow-x: auto;
  }
  .days {
    display: flex;
    gap: 3px;
    min-width: max-content;
  }
  .wd,
  .col {
    display: grid;
    grid-template-rows: 16px repeat(7, var(--c, 12px));
    gap: 3px;
  }
  .wd {
    padding-right: 4px;
    color: var(--ink-3);
    font-size: 10px;
    line-height: var(--c, 12px);
  }
  .ml {
    color: var(--ink-3);
    font-size: 10px;
    white-space: nowrap;
    width: var(--c, 12px);
    overflow: visible;
  }
  .d {
    width: var(--c, 12px);
    height: var(--c, 12px);
    border-radius: 3px;
    background: var(--surface-2);
  }
  .d.l1 {
    background: color-mix(in srgb, var(--accent) 25%, var(--surface));
  }
  .d.l2 {
    background: color-mix(in srgb, var(--accent) 50%, var(--surface));
  }
  .d.l3 {
    background: color-mix(in srgb, var(--accent) 75%, var(--surface));
  }
  .d.l4 {
    background: var(--accent);
  }
  .d.lx {
    background: transparent;
  }
  .legend {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 3px;
    margin-top: var(--space-2);
    color: var(--ink-3);
    font-size: var(--text-xs);
  }
  .legend span:first-child {
    margin-right: 4px;
  }
  .legend span:last-child {
    margin-left: 4px;
  }
  /* week by week */
  .switches {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .segmented.small > :global(button) {
    height: 32px;
    padding: 0 var(--space-3);
    font-size: var(--text-sm);
  }
  .vol {
    position: relative;
  }
  .ymax {
    position: absolute;
    top: -2px;
    left: 0;
    color: var(--ink-3);
    font-size: var(--text-xs);
  }
  .vbars {
    display: flex;
    align-items: end;
    gap: 2px;
    height: 160px;
    padding-top: 18px;
    border-bottom: 1px solid var(--sep);
  }
  .vb {
    flex: 1;
    min-width: 2px;
    height: var(--h);
    border-radius: 2px 2px 0 0;
    background: var(--accent);
  }
  .vbars.monthly {
    gap: 8px;
  }
  .vaxis {
    display: flex;
    gap: 2px;
    margin-top: 4px;
    color: var(--ink-3);
    font-size: var(--text-xs);
  }
  .vaxis span {
    flex: 1;
    min-width: 2px;
    white-space: nowrap;
    overflow: visible;
  }
  .vaxis.monthly {
    gap: 8px;
    text-align: center;
  }
  @media (max-width: 960px) {
    .yr,
    .split {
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
