<script lang="ts">
  /**
   * The calendar: a week (seven columns on a computer, days under each other on a phone) or a month (a grid). A
   * workout of the plan, a done activity and what Garmin has planned, each opening its own page.
   */
  import { goto } from '$app/navigation';
  import type { DataOf } from '#lib/kit/index.ts';
  import { Icon, PageHead, Pager, useT } from '#lib/ui/index.ts';
  import { addDays } from '#lib/training/model.ts';
  import Penguin from '#lib/Penguin.svelte';
  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();
  const days = $derived.by(() => {
    const out: string[] = [];
    for (let d = data.first; d <= data.last; d = addDays(d, 1)) out.push(d);
    return out;
  });
  const byDay = $derived.by(() => {
    const m = new Map<string, typeof data.entries>();
    for (const e of data.entries) m.set(e.day, [...(m.get(e.day) ?? []), e]);
    return m;
  });
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString(t.locale, { ...o, timeZone: 'UTC' });
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const title = $derived(
    data.view === 'week' ? `${fmt(data.first, { day: 'numeric', month: 'short' })} – ${fmt(data.last, { day: 'numeric', month: 'short', year: 'numeric' })}` : cap(fmt(data.at, { month: 'long', year: 'numeric' }))
  );
  const step = (n: number) => (data.view === 'week' ? addDays(data.first, 7 * n) : addDays(`${data.at.slice(0, 7)}-15`, 30 * n));
  const to = (d: string | null) => goto(`?view=${data.view}${d ? `&d=${d}` : ''}`, { noScroll: true, replaceState: true });
  const inMonth = (d: string) => d.slice(0, 7) === data.at.slice(0, 7);
  const isNow = $derived(data.today >= data.first && data.today <= data.last && (data.view === 'week' || inMonth(data.today)));
  const done = (e: (typeof data.entries)[number]) => e.done && e.part === 'training';
</script>

<PageHead
  title={t('Calendar')}
  views={[
    { href: `/calendar?view=week&d=${data.at}`, label: t('Week') },
    { href: `/calendar?view=month&d=${data.at}`, label: t('Month') }
  ]}
  current={`/calendar?view=${data.view}&d=${data.at}`}>
  {#snippet actions()}
    <a class="btn-primary" href="/workout/new?day={data.view === 'week' && !isNow ? data.first : data.today}"><Icon name="plus" size={20} />{t('Plan a workout')}</a>
  {/snippet}
</PageHead>

<section class="card cal">
  <Pager key={`${data.view}${data.first}`} label={t('Periods')} prevLabel={t('Earlier')} nextLabel={t('Later')} onprev={() => to(step(-1))} onnext={() => to(step(1))}>
    {#snippet head()}<h2>{title}</h2>{/snippet}
    {#snippet actions()}{#if !isNow}<button type="button" class="btn btn-sm" onclick={() => to(null)}>{t('Today')}</button>{/if}{/snippet}

    {#if data.view === 'week'}
      <div class="week">
        {#each days as d (d)}
          <div class="day" class:today={d === data.today}>
            <div class="dh"><span>{fmt(d, { weekday: 'short' })}</span><b>{Number(d.slice(8))}</b></div>
            <div class="items">
              {#each byDay.get(d) ?? [] as e (e.id + e.part)}
                <a class="item" class:done={done(e)} class:garmin={e.part === 'health'} href={e.href ?? '#'}>
                  <span class="it">{#if e.time}<span class="tm">{e.time}</span>{/if}{e.title}</span>
                  {#if e.note}<span class="nt">{e.note}</span>{/if}
                </a>
              {/each}
            </div>
          </div>
        {/each}
      </div>
      {#if !data.entries.length}
        <div class="empty"><Penguin size={72} /><p>{t('Nothing this week yet.')}</p></div>
      {/if}
    {:else}
      <div class="month" role="grid" aria-label={title}>
        {#each [0, 1, 2, 3, 4, 5, 6] as i (i)}<div class="wd" role="columnheader">{fmt(days[i], { weekday: 'short' })}</div>{/each}
        {#each days as d (d)}
          <a class="cell" class:out={!inMonth(d)} class:today={d === data.today} href="?view=week&d={d}" role="gridcell" aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}>
            <b>{Number(d.slice(8))}</b>
            {#each (byDay.get(d) ?? []).slice(0, 3) as e (e.id + e.part)}
              <span class="chip" class:done={done(e)} class:garmin={e.part === 'health'}>{e.title}</span>
            {/each}
            {#if (byDay.get(d)?.length ?? 0) > 3}<span class="more">+{(byDay.get(d)?.length ?? 0) - 3}</span>{/if}
          </a>
        {/each}
      </div>
    {/if}
  </Pager>
  <p class="key">
    <span><i class="k plan"></i>{t('Planned')}</span>
    <span><i class="k done"></i>{t('Done')}</span>
    <span><i class="k garmin"></i>{t('From Garmin')}</span>
  </p>
</section>

<style>
  .cal h2 {
    font-size: var(--text-lg);
  }
  .week {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-4);
  }
  .day {
    display: grid;
    grid-template-columns: 52px minmax(0, 1fr);
    gap: var(--space-3);
    padding: var(--space-2);
    border-radius: var(--radius-sm);
  }
  .day.today {
    background: var(--surface-2);
  }
  .dh {
    display: grid;
    justify-items: center;
    align-content: start;
    color: var(--ink-2);
    font-size: var(--text-xs);
  }
  .dh b {
    color: var(--ink);
    font-size: var(--text-lg);
    font-weight: 500;
  }
  .items {
    display: grid;
    gap: var(--space-1);
    align-content: start;
    min-height: 40px;
  }
  .item {
    display: grid;
    padding: 6px 8px;
    border-radius: var(--radius-xs);
    background: var(--accent-tint);
    color: var(--ink);
    text-decoration: none;
    font-size: var(--text-sm);
    min-width: 0;
  }
  .item.done {
    background: var(--accent);
    color: #fff;
  }
  .item.garmin {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--field-border);
    color: var(--ink);
  }
  .it {
    font-weight: 500;
    overflow-wrap: anywhere;
  }
  .tm {
    margin-right: 6px;
    font-variant-numeric: tabular-nums;
    opacity: 0.85;
  }
  .nt {
    font-size: var(--text-xs);
    opacity: 0.85;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .empty {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-top: var(--space-3);
  }
  .empty p {
    margin: 0;
  }
  .month {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 4px;
    margin-top: var(--space-4);
  }
  .wd {
    color: var(--ink-2);
    font-size: var(--text-xs);
    text-align: center;
  }
  .cell {
    display: grid;
    align-content: start;
    gap: 3px;
    min-height: 92px;
    padding: 6px;
    border-radius: var(--radius-xs);
    border: 1px solid var(--sep);
    color: var(--ink);
    text-decoration: none;
    min-width: 0;
  }
  .cell.out {
    background: var(--surface-2);
    color: var(--ink-2);
  }
  .cell.today {
    border-color: var(--accent);
  }
  .cell b {
    font-weight: 500;
    font-size: var(--text-sm);
  }
  .chip {
    padding: 2px 4px;
    border-radius: 3px;
    background: var(--accent-tint);
    font-size: var(--text-xs);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip.done {
    background: var(--accent);
    color: #fff;
  }
  .chip.garmin {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--field-border);
  }
  .more {
    color: var(--ink-2);
    font-size: var(--text-xs);
  }
  .key {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    margin: var(--space-4) 0 0;
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  .key span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .k {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    background: var(--accent-tint);
  }
  .k.done {
    background: var(--accent);
  }
  .k.garmin {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--field-border);
  }
  /* A computer: the week in seven columns. */
  @media (min-width: 961px) {
    .week {
      grid-template-columns: repeat(7, minmax(0, 1fr));
    }
    .day {
      grid-template-columns: 1fr;
      align-content: start;
      min-height: 280px;
      border: 1px solid var(--sep);
    }
    .dh {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
  }
  @media (max-width: 560px) {
    .cell {
      min-height: 56px;
      padding: 4px 3px;
    }
    .chip {
      height: 6px;
      padding: 0;
      font-size: 0;
    }
  }
</style>
