<script lang="ts">
  /**
   * The values of one set, each a number with − and + (and typed in the middle): kg and reps, or the time. Used under
   * an opened set row and inside the timer. An empty value shows last time's in grey, and a step starts from it.
   */
  import { useT } from '#lib/ui/index.ts';
  import { fmtN } from '../gym';
  import type { SetSpec, Unit } from '../model';

  let { set, unit, prev = null, pair = false, onchange }: { set: SetSpec; unit: Unit; prev?: SetSpec | null; pair?: boolean; onchange: () => void } = $props();
  const t = useT();
  type F = 'kg' | 'reps' | 'time';
  const STEP = $derived<Record<F, number>>({ kg: 2.5, reps: 1, time: unit === 'minutes' ? 60 : 5 });
  const get = (f: F): number | undefined => (f === 'kg' ? set.kg : f === 'reps' ? set.reps : set.seconds);
  const hint = (f: F): number | undefined => (f === 'kg' ? prev?.kg : f === 'reps' ? prev?.reps : prev?.seconds);
  const shown = (f: F, v: number | undefined) => (v == null ? '' : f === 'time' && unit === 'minutes' ? fmtN(v / 60, t.locale) : fmtN(v, t.locale));
  function put(f: F, v: number | undefined) {
    if (v != null) v = Math.max(0, f === 'kg' ? Math.round(v * 4) / 4 : Math.round(v));
    if (f === 'kg') set.kg = v;
    else if (f === 'reps') set.reps = v;
    else set.seconds = v;
    onchange();
  }
  const step = (f: F, d: number) => put(f, (get(f) ?? hint(f) ?? 0) + d * STEP[f]);
  function typed(f: F, raw: string) {
    const n = Number(raw.trim().replace(',', '.'));
    put(f, raw.trim() === '' || !Number.isFinite(n) ? undefined : f === 'time' && unit === 'minutes' ? n * 60 : n);
  }
  const fields = $derived<[F, string][]>(
    unit === 'reps' ? [['kg', pair ? t('kg together') : 'kg'], ['reps', t('reps')]] : [['time', unit === 'minutes' ? t('minutes') : t('seconds')]]
  );
</script>

<div class="sfs" class:one={fields.length === 1}>
  {#each fields as [f, label] (f)}
    <div class="sf">
      <small>{label}</small>
      <div class="sf-row">
        <button type="button" aria-label={t('Less: {what}', { what: label })} onclick={() => step(f, -1)}>−</button>
        <input
          inputmode={f === 'kg' ? 'decimal' : 'numeric'}
          aria-label={label}
          value={shown(f, get(f))}
          placeholder={shown(f, hint(f)) || '0'}
          onchange={(ev) => typed(f, ev.currentTarget.value)}
        />
        <button type="button" aria-label={t('More: {what}', { what: label })} onclick={() => step(f, 1)}>+</button>
      </div>
    </div>
  {/each}
</div>

<style>
  .sfs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  .sfs.one {
    grid-template-columns: 1fr;
  }
  .sf {
    padding: 6px;
    border-radius: var(--radius-sm);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--sep);
    text-align: center;
  }
  small {
    display: block;
    color: var(--ink-2);
    font-size: var(--text-xs);
  }
  .sf-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .sf-row button {
    flex: none;
    width: var(--tap);
    height: var(--tap);
    border: 0;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
    font-size: 1.375rem;
    cursor: pointer;
  }
  input {
    flex: 1;
    width: 0;
    min-width: 0;
    height: var(--tap);
    padding: 0;
    border: 0;
    background: none;
    text-align: center;
    font: inherit;
    font-size: 1.5rem;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  input::placeholder {
    color: var(--ink-3);
  }
</style>
