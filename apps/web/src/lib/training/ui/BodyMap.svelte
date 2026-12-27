<script lang="ts">
  import { useT } from '#lib/ui/index.ts';
  import { BODY } from '../body';

  /**
   * The body, front and back, with muscles filled by score 0-1 (colour per muscle, red by default). With `pick`, a
   * muscle can be tapped (the muscle map's own page); `selected` is outlined.
   */
  let {
    scores,
    colors = {},
    pick,
    selected = null
  }: { scores: Record<string, number>; colors?: Record<string, string>; pick?: (m: string) => void; selected?: string | null } = $props();
  const t = useT();
  const fill = (m: string | null) => {
    const v = m ? scores[m] || 0 : 0;
    return v > 0 ? (colors[m!] ?? 'var(--critical)') : m ? 'var(--body)' : 'var(--body-2)';
  };
  const opacity = (m: string | null) => {
    const v = m ? scores[m] || 0 : 0;
    return v > 0 ? (0.25 + 0.75 * Math.min(1, v)).toFixed(2) : undefined;
  };
</script>

<svg viewBox="0 0 216 214" role="img" aria-label={t('A body with the muscles that work marked')} class:pickable={!!pick}>
  {#each [['f', 0], ['b', 116]] as [side, dx] (side)}
    <g transform="translate({dx} 0)">
      {#each BODY[side as 'f' | 'b'] as [m, pts], i (i)}
        {#each pts as pt, j (j)}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions: the page lists every muscle as a button too -->
          <polygon points={pt} fill={fill(m)} fill-opacity={opacity(m)} class:sel={!!m && m === selected} class:muscle={!!m} onclick={() => m && pick?.(m)} />
        {/each}
      {/each}
    </g>
  {/each}
  <text x="50" y="211" text-anchor="middle" font-size="9" fill="var(--ink-3)">{t('front')}</text>
  <text x="166" y="211" text-anchor="middle" font-size="9" fill="var(--ink-3)">{t('back')}</text>
</svg>

<style>
  .pickable .muscle {
    cursor: pointer;
  }
  .pickable .muscle:hover {
    filter: brightness(0.92);
  }
  .sel {
    stroke: var(--ink);
    stroke-width: 0.8;
  }
</style>
