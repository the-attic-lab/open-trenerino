<script lang="ts">
  /** The icon of a metric, from the app's hand-drawn set: no tile under it, in the text's colour. */
  import Icon from '#lib/ui/Icon.svelte';
  const NAMES: Record<string, string> = {
    sleep: 'sleep',
    hrv: 'pulse',
    body_battery: 'chart',
    resting_heart_rate: 'health',
    stress: 'pulse',
    steps: 'run',
    training_readiness: 'timer',
    weight: 'weight'
  };
  let { metric, size = 22 }: { metric: string; size?: number } = $props();
</script>

<span class="mi"><Icon name={NAMES[metric] ?? 'chart'} size={Math.min(size, 22)} /></span>

<style>
  .mi {
    display: inline-grid;
    place-items: center;
    flex: none;
    color: var(--ink-2);
  }
</style>
