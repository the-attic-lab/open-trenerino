<script lang="ts">
  import '../app.css';
  import '#lib/controls.css';
  import '#lib/ui.css';
  import { navigating } from '$app/state';
  import { provideLanguage } from '#lib/i18n/index.ts';
  import { NAME } from '#lib/brand.ts';
  let { data, children } = $props();
  provideLanguage(() => data.lang);

  // A thin bar at the top while a page loads, shown only after 150 ms so quick ones do not flicker.
  let loading = $state(false);
  $effect(() => {
    if (!navigating.to) {
      loading = false;
      return;
    }
    const timer = setTimeout(() => (loading = true), 150);
    return () => clearTimeout(timer);
  });
</script>

<svelte:head><title>{NAME}</title></svelte:head>
{#if loading}<div class="loading" aria-hidden="true"></div>{/if}
{@render children()}

<style>
  .loading {
    position: fixed;
    inset: 0 0 auto;
    height: 3px;
    z-index: 100;
    background: var(--neon-band);
  }
</style>
