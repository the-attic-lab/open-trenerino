<script lang="ts">
  /** Garmin, Strava and Withings: each a card with its state, a sign-in when needed, its sync and its actions. */
  import { invalidateAll } from '$app/navigation';
  import { onMount } from 'svelte';
  import { enhance, HowTo, useT } from '#lib/ui/index.ts';
  import type { SourceStatus } from '#lib/kit/index.ts';
  let { data, form } = $props();
  const t = useT();
  const f = $derived(form as { source?: string; error?: string; done?: string; mfa?: boolean; email?: string } | null);
  const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(t.locale, { dateStyle: 'medium', timeStyle: 'short' }) : '');

  // While a sync runs, the page follows it.
  const busy = $derived((data.sources as SourceStatus[]).some((s) => s.sync?.state === 'running' || s.sync?.state === 'queued'));
  onMount(() => {
    const id = setInterval(() => busy && invalidateAll(), 4000);
    return () => clearInterval(id);
  });
</script>

{#if f?.done}<p class="done" role="status">{f.done}</p>{/if}

{#each data.sources as s (s.id)}
  <section class="card source">
    <header>
      <h2>{s.name}</h2>
      {#if s.state === 'connected'}<span class="status">{s.account ?? t('Connected')}</span>{:else if s.state === 'reconnect'}<span class="status warn">{t('Sign in again')}</span>{/if}
    </header>
    {#if s.id === 'garmin' || s.state === 'connected'}
      {#if s.help}<p class="muted">{s.help}</p>{/if}
    {:else}
      <HowTo title={t('Connect {name}', { name: s.name })}>
        <ol>
          {#if s.id === 'strava'}
            <li>{t('Open strava.com/settings/api and create an app (free, for your own account).')}</li>
            <li>{t('Authorization Callback Domain: {host}', { host: new URL(data.base).hostname })}</li>
          {:else}
            <li>{t('Open developer.withings.com/dashboard and create an application (free).')}</li>
            <li>{t('Callback URL: {url}', { url: `${data.base}/connect/oauth` })}</li>
          {/if}
          <li>{t('Copy its client ID and secret into the fields below and allow access.')}</li>
        </ol>
      </HowTo>
    {/if}

    {#if s.state !== 'connected'}
      {#if s.id === 'garmin'}
        <form method="POST" action="?/garmin" use:enhance class="form">
          <label class="field">{t('Garmin e-mail')}<input name="email" type="email" autocomplete="off" required value={f?.source === 'garmin' ? (f.email ?? '') : ''} /></label>
          <label class="field">{t('Garmin password')}<input name="password" type="password" autocomplete="off" required /></label>
          {#if f?.source === 'garmin' && f.mfa}<label class="field">{t('Code from Garmin')}<input name="mfa" inputmode="numeric" autocomplete="one-time-code" required /></label>{/if}
          {#if f?.source === 'garmin' && f.error}<p class="error" role="alert">{f.error}</p>{/if}
          <div><button class="btn-primary">{t('Connect Garmin')}</button></div>
        </form>
      {:else}
        <form method="POST" action="?/connect" use:enhance class="form">
          <input type="hidden" name="provider" value={s.id} />
          <label class="field">{t('Client ID')}<input name="client_id" autocomplete="off" required={s.state === 'not_connected'} /></label>
          <label class="field">{t('Client secret')}<input name="client_secret" type="password" autocomplete="off" required={s.state === 'not_connected'} /></label>
          {#if f?.source === s.id && f.error}<p class="error" role="alert">{f.error}</p>{/if}
          <div><button class="btn">{t('Connect {name}', { name: s.name })}</button></div>
        </form>
      {/if}
    {/if}

    {#if s.facts?.length}
      <dl class="facts">
        {#each s.facts as x (x.label)}<div><dt>{x.label}</dt><dd>{x.value}</dd></div>{/each}
      </dl>
    {/if}

    {#if s.sync}
      <p class="sync" class:bad={s.sync.state === 'failed'}>
        {#if s.sync.state === 'running'}{s.sync.label ?? t('Syncing…')}{#if s.sync.progress != null} · {Math.round(s.sync.progress * 100)}%{/if}
        {:else if s.sync.state === 'queued'}{s.sync.label ?? t('Waiting for the sync service…')}
        {:else if s.sync.state === 'failed'}{s.sync.error}
        {:else if s.sync.lastAt}{t('Last sync {when}', { when: when(s.sync.lastAt) })}{/if}
        {#if s.sync.label && s.sync.state === 'idle'} · {s.sync.label}{/if}
      </p>
    {/if}

    {#if s.actions?.length}
      <div class="acts">
        {#each s.actions as a (a.id)}
          <form method="POST" action="?/act" use:enhance class="act">
            <input type="hidden" name="source" value={s.id} /><input type="hidden" name="action" value={a.id} />
            {#if a.date}<label class="field">{a.date.label}<input type="date" name="date" value={a.date.default} min={a.date.min} max={a.date.max} /></label>{/if}
            <button class="btn" disabled={a.disabled}>{a.label}</button>
            {#if a.help}<span class="note muted">{a.help}</span>{/if}
          </form>
        {/each}
      </div>
    {/if}
    {#if f?.source === s.id && f.error && s.state === 'connected'}<p class="error" role="alert">{f.error}</p>{/if}

    {#if s.state !== 'not_connected'}
      <form method="POST" action="?/disconnect" use:enhance><input type="hidden" name="source" value={s.id} /><button class="btn-plain danger">{t('Disconnect')}</button></form>
    {/if}
  </section>
{/each}

<style>
  .source {
    display: grid;
    gap: var(--space-4);
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-wrap: wrap;
  }
  h2 {
    flex: 1;
  }
  .status {
    display: inline-flex;
    align-items: center;
    height: 22px;
    padding: 0 6px;
    border-radius: var(--radius-xs);
    background: var(--surface-2);
    color: var(--ink-2);
    font-size: var(--text-xs);
    font-weight: 500;
  }
  .status.warn {
    background: #fbedd1;
    color: #8d5e00;
  }
  .form {
    display: grid;
    gap: var(--space-3);
    max-width: 420px;
  }
  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: var(--space-3);
    margin: 0;
  }
  .facts dt {
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  .facts dd {
    margin: 2px 0 0;
    font-weight: 500;
  }
  .sync {
    margin: 0;
    color: var(--ink-2);
    font-size: var(--text-sm);
  }
  .sync.bad {
    color: var(--critical-ink);
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    align-items: end;
  }
  .act {
    display: grid;
    gap: var(--space-2);
  }
  .note {
    font-size: var(--text-xs);
    max-width: 32ch;
  }
  .danger {
    color: var(--critical-ink);
  }
  .done {
    margin: 0;
  }
</style>
