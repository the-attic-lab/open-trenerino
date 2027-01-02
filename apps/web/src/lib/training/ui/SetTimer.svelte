<script lang="ts">
  /**
   * The workout timer, for one set at a time. Work counts up from Start (a timed set counts down and ends by
   * itself); "End work" marks the set done and the rest begins, as long as the exercise's rest. The bubble in the
   * corner shows the clock and opens the timer on half the screen: the set's values to correct, the rest length,
   * and one large button for what comes next. A set row's "Timer" opens it on that set.
   */
  import { Icon, Sheet, useT } from '#lib/ui/index.ts';
  import { restOf } from '../gym';
  import type { ExerciseItem, Item, SetSpec } from '../model';
  import { mmss } from '../timer';
  import SetFields from './SetFields.svelte';

  let {
    items,
    prevOf,
    pairOf,
    ondone,
    onchange
  }: {
    items: Item[];
    /** Last time's values of a set, the grey hints. */
    prevOf: (e: ExerciseItem, j: number) => SetSpec | null;
    pairOf: (e: ExerciseItem) => boolean;
    /** Mark a set done (the page checks its values and keeps the records); false when it could not. */
    ondone: (e: ExerciseItem, s: SetSpec) => boolean;
    onchange: () => void;
  } = $props();
  const t = useT();

  type Phase = 'work' | 'rest';
  let target = $state<{ e: ExerciseItem; s: SetSpec } | null>(null);
  let phase = $state<Phase | null>(null);
  let t0 = $state(0);
  let total = $state(0);
  let now = $state(Date.now());
  let open = $state(false);
  let over = $state(false);
  let iv: ReturnType<typeof setInterval> | undefined;
  let lock: { release: () => Promise<void> } | null = null;
  // 0 is no rest: the next set is ready at once
  const PRE = [0, 15, 30, 45, 60, 90, 120, 180];

  const buzz = (p: number | number[]) => {
    try {
      navigator.vibrate?.(p);
    } catch {
      /* none */
    }
  };
  async function keepAwake(on: boolean) {
    try {
      if (on && !lock) lock = (await (navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen')) ?? null;
      else if (!on && lock) {
        await lock.release();
        lock = null;
      }
    } catch {
      lock = null;
    }
  }

  const exercises = $derived(items.filter((i): i is ExerciseItem => i.kind === 'exercise'));
  /** The first set not done: in the same exercise after `from`, else in the exercises after it, else anywhere. */
  function nextSet(from?: { e: ExerciseItem; s: SetSpec } | null): { e: ExerciseItem; s: SetSpec } | null {
    const list = exercises;
    const start = from ? Math.max(0, list.indexOf(from.e)) : 0;
    for (let k = 0; k < list.length; k++) {
      const e = list[(start + k) % list.length];
      const s = e.sets.find((x) => !x.done);
      if (s) return { e, s };
    }
    return null;
  }
  const timed = (e: ExerciseItem) => e.unit !== 'reps';
  const elapsed = $derived(Math.max(0, Math.floor((now - t0) / 1000)));
  const left = $derived(Math.max(0, Math.ceil((t0 + total * 1000 - now) / 1000)));
  /** Work on reps counts up; a timed set and the rest count down. */
  const counting = $derived(phase === 'rest' || (phase === 'work' && !!target && timed(target.e) && total > 0));
  const clockText = $derived(!phase ? '' : counting ? mmss(left) : mmss(elapsed));
  const frac = $derived(!phase ? 0 : counting ? (total ? left / total : 0) : (elapsed % 60) / 60);
  const where = $derived(target ? { j: target.e.sets.indexOf(target.s), n: target.e.sets.length } : null);
  const restLen = $derived(target ? restOf(target.e) : 90);

  function run(p: Phase, seconds: number) {
    phase = p;
    t0 = Date.now();
    now = t0;
    total = seconds;
    over = false;
    keepAwake(true);
    clearInterval(iv);
    iv = setInterval(tick, 250);
  }
  function tick() {
    now = Date.now();
    if (!phase || !counting || left > 0 || over) return;
    over = true;
    if (phase === 'work' && target) {
      buzz([200, 100, 200]);
      endWork();
    } else buzz([200, 100, 200, 100, 200]);
  }
  /** Start work on a set (a row's "Timer", or the big button). */
  export function start(e: ExerciseItem, s: SetSpec) {
    target = { e, s };
    run('work', timed(e) ? (s.seconds ?? prevOf(e, e.sets.indexOf(s))?.seconds ?? 0) : 0);
    open = true;
    buzz(12);
  }
  /** A set was marked done (here or in its row): the rest of its exercise starts, aimed at the next set. */
  export function rested(e: ExerciseItem, s: SetSpec) {
    const len = restOf(e);
    target = nextSet({ e, s });
    if (!target || len <= 0) return stop();
    run('rest', len);
  }
  export function stop() {
    clearInterval(iv);
    phase = null;
    over = false;
    keepAwake(false);
  }
  function endWork() {
    if (!target) return;
    const { e, s } = target;
    // A timed set with no time of its own and none from last time: the clock's time is its time.
    if (phase === 'work' && timed(e) && s.seconds == null && !prevOf(e, e.sets.indexOf(s))?.seconds && elapsed > 0) s.seconds = elapsed;
    if (!ondone(e, s)) return;
    buzz(15);
  }
  function openTimer() {
    if (!target || target.s.done) target = nextSet(target);
    open = true;
  }
  function setRest(sec: number) {
    if (!target) return;
    target.e.rest_s = sec;
    onchange();
    if (phase === 'rest' && sec <= 0) stop();
    else if (phase === 'rest') {
      total = sec;
      over = false;
    }
    buzz(8);
  }
  function adj(d: number) {
    total = Math.max(5, total + d);
    if (left > 0) over = false;
    buzz(8);
  }
  $effect(() => () => {
    clearInterval(iv);
    keepAwake(false);
  });
  const RC = 2 * Math.PI * 45;
  const RB = 2 * Math.PI * 31;
  const label = $derived(phase === 'work' ? t('Work') : phase === 'rest' ? (over ? t('Rest is over') : t('Rest')) : t('Timer'));
</script>

{#if exercises.length}
  <button type="button" class="fab" class:work={phase === 'work'} class:idle={!phase} aria-label={phase ? t('{phase}: {time}, open the timer', { phase: label, time: clockText }) : t('Open the timer')} onclick={openTimer}>
    <svg viewBox="0 0 68 68" aria-hidden="true">
      <circle class="bg" cx="34" cy="34" r="31" />
      {#if phase}<circle class="fg" cx="34" cy="34" r="31" stroke-dasharray={RB.toFixed(1)} stroke-dashoffset={(RB * (1 - frac)).toFixed(1)} />{/if}
    </svg>
    <span>
      {#if !phase}<Icon name="timer" size={24} />{/if}
      <small>{label}</small>
      {#if phase}<b>{clockText}</b>{/if}
    </span>
  </button>
{/if}

{#if open}
  <Sheet title={target ? t(target.e.name) : t('Timer')} onclose={() => (open = false)}>
    {#if !target}
      <p class="none">{t('Every set is done.')}</p>
    {:else}
      {@const j = where?.j ?? 0}
      <p class="which">{t('Set {n} of {all}', { n: j + 1, all: where?.n ?? 1 })}</p>
      <div class="face" class:work={phase === 'work'} class:end={over}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle class="bg" cx="50" cy="50" r="45" />
          {#if phase}<circle class="fg" cx="50" cy="50" r="45" stroke-dasharray={RC.toFixed(1)} stroke-dashoffset={(RC * (1 - frac)).toFixed(1)} />{/if}
        </svg>
        <div class="in" aria-live="polite">
          <small>{label}</small>
          <b>{phase ? clockText : '0:00'}</b>
        </div>
      </div>

      <div class="main">
        {#if phase === 'work'}
          <button type="button" class="btn-primary btn-lg btn-block" onclick={endWork}><Icon name="check" size={22} />{t('End work · rest {time}', { time: mmss(restLen) })}</button>
        {:else}
          <button type="button" class="btn-primary btn-lg btn-block" onclick={() => target && start(target.e, target.s)}><Icon name="play" size={20} />{t('Start set {n}', { n: j + 1 })}</button>
        {/if}
      </div>
      {#if phase === 'rest' && !over}
        <div class="adj"><button type="button" class="btn" onclick={() => adj(-15)}>−15 s</button><button type="button" class="btn" onclick={() => adj(15)}>+15 s</button><button type="button" class="btn" onclick={stop}>{t('Skip the rest')}</button></div>
      {:else if phase === 'work'}
        <div class="adj"><button type="button" class="btn" onclick={stop}>{t('Stop the clock')}</button></div>
      {/if}

      <div class="pre" role="group" aria-label={t('Rest after a set')}>
        <span>{t('Rest')}</span>
        {#each PRE as p (p)}<button type="button" aria-pressed={restLen === p} onclick={() => setRest(p)}>{p ? mmss(p) : t('No rest')}</button>{/each}
      </div>
      <div class="cur">
        <SetFields set={target.s} unit={target.e.unit} prev={prevOf(target.e, j)} pair={pairOf(target.e)} {onchange} />
      </div>
    {/if}
  </Sheet>
{/if}

<style>
  .fab {
    position: fixed;
    right: max(14px, env(safe-area-inset-right, 0px));
    bottom: calc(max(14px, env(safe-area-inset-bottom, 0px)) + var(--fab-lift, 0px));
    z-index: 25;
    display: grid;
    place-items: center;
    width: 76px;
    height: 76px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: rgb(255 255 255 / 0.72);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow:
      inset 0 2px 5px rgb(255 255 255 / 0.9),
      var(--glass-shadow);
    color: var(--ink);
    cursor: pointer;
  }
  .fab svg {
    position: absolute;
    inset: 4px;
    width: 68px;
    height: 68px;
    transform: rotate(-90deg);
  }
  .fab circle,
  .face circle {
    fill: none;
  }
  .fab .bg {
    stroke: var(--surface-2);
    stroke-width: 5;
  }
  .fab .fg {
    stroke: var(--accent);
    stroke-width: 5;
    stroke-linecap: round;
  }
  .fab.work .fg {
    stroke: var(--serious);
  }
  .fab span {
    position: relative;
    display: grid;
    justify-items: center;
    line-height: 1.05;
  }
  .fab small {
    font-size: 0.625rem;
    font-weight: 500;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .fab b {
    font-size: 1.1875rem;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .which {
    margin: -4px 0 0;
    color: var(--ink-2);
  }
  .none {
    margin: 0;
  }
  .face {
    position: relative;
    display: grid;
    place-items: center;
    width: min(100%, 230px);
    aspect-ratio: 1;
    margin: 4px auto 10px;
  }
  .face svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
  }
  .face .bg {
    stroke: var(--surface-2);
    stroke-width: 9;
  }
  .face .fg {
    stroke: var(--accent);
    stroke-width: 9;
    stroke-linecap: round;
    transition: stroke-dashoffset 0.25s linear;
  }
  .face.work .fg {
    stroke: var(--serious);
  }
  .face.end .fg {
    stroke: var(--good);
  }
  .in {
    text-align: center;
  }
  .in small {
    display: block;
    color: var(--accent-ink);
    font-size: var(--text-sm);
    font-weight: 500;
  }
  .face.work .in small {
    color: var(--serious);
  }
  .in b {
    display: block;
    font-size: 3.75rem;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }
  .main :global(.btn-lg) {
    height: 56px;
    font-size: var(--text-base);
  }
  .adj {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .adj :global(.btn) {
    flex: 1;
    padding: 0 8px;
  }
  .pre {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin: var(--space-4) 0 var(--space-3);
  }
  .pre span {
    margin-right: 4px;
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  .pre button {
    min-height: 40px;
    padding: 0 12px;
    border: 1px solid var(--field-border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font: inherit;
    font-size: var(--text-md);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
  .pre button[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--accent-tint);
    color: var(--accent-ink);
  }
  .cur {
    padding: var(--space-2);
    border-radius: var(--radius);
    background: var(--surface-2);
  }
</style>
