<script lang="ts">
  import { EmptyState, useT } from '#lib/ui/index.ts';
  import type { DataOf } from '#lib/kit/index.ts';
  import type { load } from './+page.server';

  let { data }: { data: DataOf<typeof load> } = $props();
  const t = useT();
</script>


<section class="wrap">
  {#if data.result === 'ok'}
    <EmptyState title={t('{name} connected', { name: data.provider ?? '' })} level={1}>
      <a class="btn-primary" href="/settings/connections">{t('Back to connections')}</a>
    </EmptyState>
  {:else if data.result === 'refused'}
    <EmptyState title={t('Access was not allowed')} level={1}>
      <a class="btn" href="/settings/connections">{t('Back to connections')}</a>
    </EmptyState>
  {:else if data.result === 'error'}
    <EmptyState title={t('{name} did not accept the sign-in', { name: data.provider ?? t('The service') })} level={1}>
      <p>{t('Check the client ID and secret, and that the callback of your API app is this address.')}</p>
      <a class="btn" href="/settings/connections">{t('Back to connections')}</a>
    </EmptyState>
  {:else}
    <EmptyState title={t('This sign-in is not waiting')} level={1}>
      <p>{t('It may be older than 15 minutes or already used. Start it again.')}</p>
      <a class="btn" href="/settings/connections">{t('Back to connections')}</a>
    </EmptyState>
  {/if}
</section>

<style>
  .wrap {
    max-width: 720px;
    margin: var(--space-7) auto;
  }
</style>
