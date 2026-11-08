<script lang="ts">
  import { useT } from '#lib/ui/index.ts';
  import { NAME } from '#lib/brand.ts';
  import { page } from '$app/state';
  let { data } = $props();
  const t = useT();
  // The actions keep the request's parameters (client, return address, PKCE).
  const q = $derived(page.url.search.replace(/^\?/, ''));
</script>

<svelte:head><title>{t('Connect {app}', { app: data.client })}</title></svelte:head>

<main class="auth">
  <form method="POST" action="?/allow&{q}" class="card">
    <h1>{t('Connect {app}', { app: data.client })}</h1>
    <p>{t('{app} will read your training and health data in {name}.', { app: data.client, name: NAME })}</p>
    <label class="check"><input type="checkbox" name="write" checked={data.wantsWrite} /> {t('Let it change plans and workouts too')}</label>
    <p class="muted">{t('Returns to {host}.', { host: data.returnsTo })}</p>
    <div class="row">
      <button class="btn" formaction="?/deny&{q}">{t('Refuse')}</button>
      <button class="btn-primary">{t('Allow')}</button>
    </div>
  </form>
</main>

<style>
  .auth {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: var(--space-4);
  }
  form {
    width: min(440px, 100%);
    display: grid;
    gap: var(--space-4);
  }
  .row {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
  }
</style>
