<script lang="ts">
  /**
   * Pull to refresh in the app opened from the home screen, where the browser has none (in a tab its own stays):
   * at the top of a page, pull down and let go to load the page's data again. The page itself stays, so a running
   * timer, sets not saved yet and what is typed are kept.
   * It stays out of the way: only one finger at the very top, only a mostly vertical pull (sideways is the Pager's),
   * never from a half-screen panel or a dialog, a field, a box that is itself scrolled down, or an element marked
   * `data-no-pull`.
   */
  import { onMount } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import { useT } from '#lib/i18n/index.ts';
  import { axisOf } from './swipe';
  import { armed, ownPull, pullDistance, PULL_THRESHOLD } from './pull';

  const t = useT();
  let distance = $state(0);
  let busy = $state(false);
  let settling = $state(false);
  const ready = $derived(armed(distance));
  const progress = $derived(Math.min(1, distance / PULL_THRESHOLD));

  /** Whether a touch here may start a pull: nothing between it and the page scrolls, is open over it or opts out. */
  function pullable(target: EventTarget | null): boolean {
    if (window.scrollY > 0) return false;
    if (document.querySelector('dialog[open], [aria-modal="true"]')) return false;
    let el = target instanceof Element ? target : null;
    if (el?.closest('[data-no-pull], input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return false;
    for (; el && el !== document.body; el = el.parentElement) if (el.scrollTop > 0) return false;
    return true;
  }

  onMount(() => {
    const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!ownPull(standalone, navigator.maxTouchPoints > 0)) return;
    let start: { x: number; y: number } | null = null;
    let pulling = false;

    const reset = () => {
      start = null;
      pulling = false;
      settling = true;
      distance = 0;
    };
    const down = (e: TouchEvent) => {
      if (busy || e.touches.length !== 1 || !pullable(e.target)) return (start = null);
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      pulling = false;
      settling = false;
    };
    const moved = (e: TouchEvent) => {
      if (!start) return;
      if (e.touches.length !== 1) return reset();
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (!pulling) {
        const axis = axisOf(dx, dy);
        if (!axis) return;
        // Sideways is a swipe, upwards is scrolling, and the page may have scrolled meanwhile.
        if (axis === 'x' || dy < 0 || window.scrollY > 0) return reset();
        pulling = true;
      }
      if (e.cancelable) e.preventDefault();
      distance = pullDistance(dy);
    };
    const up = async () => {
      if (!start) return;
      const go = pulling && ready;
      start = null;
      pulling = false;
      settling = true;
      if (!go) return (distance = 0);
      busy = true;
      distance = PULL_THRESHOLD;
      try {
        await invalidateAll();
      } finally {
        busy = false;
        distance = 0;
      }
    };
    addEventListener('touchstart', down, { passive: true });
    addEventListener('touchmove', moved, { passive: false });
    addEventListener('touchend', up, { passive: true });
    addEventListener('touchcancel', reset, { passive: true });
    return () => {
      removeEventListener('touchstart', down);
      removeEventListener('touchmove', moved);
      removeEventListener('touchend', up);
      removeEventListener('touchcancel', reset);
    };
  });
</script>

{#if distance > 0 || busy}
  <div class="pull" class:settling class:ready class:busy style:--d="{distance}px" style:--p={progress} role="status" aria-live="polite">
    <span class="ring" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 12a8 8 0 1 1-2.34-5.66" /><path d="M20 4v5h-5" />
      </svg>
    </span>
    <span class="sr">{busy ? t('Refreshing…') : ready ? t('Release to refresh') : t('Pull down to refresh')}</span>
  </div>
{/if}

<style>
  .pull {
    position: fixed;
    top: env(safe-area-inset-top, 0px);
    left: 50%;
    z-index: 40;
    width: 44px;
    height: 44px;
    margin-left: -22px;
    pointer-events: none;
    transform: translateY(calc(var(--d) - 44px)) scale(calc(0.6 + var(--p) * 0.4));
    opacity: var(--p);
  }
  .pull.settling {
    transition:
      transform 0.25s ease,
      opacity 0.25s ease;
  }
  .ring {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 999px;
    color: var(--accent);
    background:
      radial-gradient(closest-side, var(--surface) calc(100% - 3px), transparent calc(100% - 2px)),
      conic-gradient(var(--accent) calc(var(--p) * 360deg), var(--sep) 0);
    box-shadow: var(--shadow-pop);
  }
  .ring svg {
    transform: rotate(calc(var(--p) * 270deg));
  }
  .ready .ring,
  .busy .ring {
    color: var(--surface);
    background:
      radial-gradient(closest-side, var(--accent) calc(100% - 3px), transparent calc(100% - 2px)),
      var(--accent);
  }
  @media (prefers-reduced-motion: no-preference) {
    .busy .ring svg {
      animation: spin 0.8s linear infinite;
    }
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
