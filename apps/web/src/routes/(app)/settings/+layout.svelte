<script lang="ts">
  /** Settings: the account, connected services, the AI coach and the household, as views of one screen. */
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { PageHead, useT } from '#lib/ui/index.ts';
  let { children }: { children: Snippet } = $props();
  const t = useT();
  const views = $derived([
    { href: '/settings', label: t('Account') },
    { href: '/settings/connections', label: t('Connections') },
    { href: '/settings/coach', label: t('AI coach') },
    ...(page.data.user?.role === 'admin'
      ? [
          { href: '/settings/household', label: t('Household') },
          { href: '/settings/system', label: t('Server') }
        ]
      : [])
  ]);
</script>

<PageHead title={t('Settings')} {views} />
<div class="settings">{@render children()}</div>

<style>
  .settings.settings {
    display: grid;
    gap: var(--space-5);
    max-width: 720px;
  }
</style>
