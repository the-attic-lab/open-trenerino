<script lang="ts">
  import { page } from '$app/state';
  import Penguin from '#lib/Penguin.svelte';
  import { useT } from '#lib/i18n/index.ts';
  const t = useT();
  const missing = $derived(page.status === 404);
</script>

<svelte:head><title>{missing ? t('Not found') : t('Error')}</title></svelte:head>

<section class="card oops">
  <Penguin size={110} />
  <h1>{missing ? t('There is no page here') : t('Something went wrong')}</h1>
  {#if !missing && page.error?.message && page.error.message !== 'Something went wrong'}<p>{t(page.error.message)}</p>{/if}
  {#if page.error?.id}<p class="muted">{t('Error code {id}', { id: page.error.id })}</p>{/if}
  <a class="btn-primary" href="/">{t('Back to training')}</a>
</section>

<style>
  .oops {
    max-width: 420px;
    margin: var(--space-7) auto;
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    text-align: center;
  }
</style>
