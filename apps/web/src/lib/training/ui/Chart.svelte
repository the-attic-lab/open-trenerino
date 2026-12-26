<script lang="ts">
  import { fmtN, fmtShort } from '../gym';

  /** The progress line of an exercise: grid, the line drawn in, the last point in red with its value. */
  /** `ghost`: one session so far: a grey line of the shape to come, the one point, and a short note on top. */
  let { pts, locale = 'en', ghost = '' }: { pts: { d: string; v: number }[]; locale?: string; ghost?: string } = $props();
  const shape = [0.62, 0.56, 0.58, 0.47, 0.42, 0.44, 0.33];
  const W = 340, H = 180, pl = 34, pr = 14, pt = 18, pb = 24;
  const P = $derived(pts.length === 1 ? [pts[0], pts[0]] : pts);
  const range = $derived.by(() => {
    const vs = P.map((p) => p.v);
    let mn = Math.min(...vs), mx = Math.max(...vs);
    if (mx - mn < 1) { mn -= 5; mx += 5; }
    const pad = (mx - mn) * 0.15;
    return { mn: Math.max(0, mn - pad), mx: mx + pad };
  });
  const x = (i: number) => pl + (W - pl - pr) * (i / (P.length - 1));
  const y = (v: number) => pt + (H - pt - pb) * (1 - (v - range.mn) / (range.mx - range.mn));
  const L = $derived(P.length - 1);
  const line = $derived(P.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' '));
</script>

{#if ghost}
  <svg viewBox="0 0 {W} {H}" aria-hidden="true">
    {#each [0.25, 0.5, 0.75] as f (f)}<line x1={pl} x2={W - pr} y1={pt + (H - pt - pb) * f} y2={pt + (H - pt - pb) * f} stroke="var(--grid)" />{/each}
    <path d={shape.map((v, i) => `${i ? 'L' : 'M'}${(pl + ((W - pl - pr) * i) / (shape.length - 1)).toFixed(1)} ${(pt + (H - pt - pb) * v).toFixed(1)}`).join(' ')} fill="none" stroke="var(--ink-4)" stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round" opacity="0.7" />
    <circle cx={pl} cy={pt + (H - pt - pb) * shape[0]} r="5" fill="var(--accent)" />
    <text x={pl + 10} y={pt + (H - pt - pb) * shape[0] - 10} font-size="14" font-weight="500" fill="var(--ink)">{fmtN(pts[0].v, locale)}</text>
    <text x={W / 2} y={H - 8} font-size="12" fill="var(--ink-2)" text-anchor="middle">{ghost}</text>
  </svg>
{:else}
<svg viewBox="0 0 {W} {H}" aria-hidden="true">
  {#each [range.mn, (range.mn + range.mx) / 2, range.mx] as tk (tk)}
    <line x1={pl} x2={W - pr} y1={y(tk)} y2={y(tk)} stroke="var(--grid)" />
    <text x={pl - 6} y={y(tk) + 4} text-anchor="end" font-size="11" fill="var(--ink-3)">{Math.round(tk)}</text>
  {/each}
  <path d={line} fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
  {#each P as p, i (i)}
    <circle cx={x(i)} cy={y(p.v)} r={i === L ? 5 : 3.5} fill={i === L ? 'var(--accent)' : 'var(--surface)'} stroke={i === L ? 'var(--accent)' : 'var(--ink)'} stroke-width="2" />
  {/each}
  <text x={pl} y={H - 5} font-size="11" fill="var(--ink-3)">{fmtShort(P[0].d, locale)}</text>
  <text x={W - pr} y={H - 5} font-size="11" fill="var(--ink-3)" text-anchor="end">{fmtShort(P[L].d, locale)}</text>
  <text x={Math.min(x(L), W - pr)} y={y(P[L].v) - 11} font-size="15" font-weight="600" fill="var(--ink)" text-anchor="end" style:font-family="var(--font-rounded)">{fmtN(P[L].v, locale)}</text>
</svg>
{/if}
