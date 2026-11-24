<script lang="ts">
  import { enhance, HowTo, useT } from '#lib/ui/index.ts';
  let { data, form } = $props();
  const t = useT();
  const f = $derived(form as { token?: string; name?: string; error?: string } | null);
  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(t.locale, { dateStyle: 'medium', timeStyle: 'short' }) : t('never'));
  const copy = (s: string) => navigator.clipboard?.writeText(s);
  const claudeCode = $derived(f?.token ? `claude mcp add --transport http opentrenerino ${data.address} --header "Authorization: Bearer ${f.token}"` : '');
</script>

<section class="card">
  <div class="headrow">
    <h2>{t('Address of the server')}</h2>
    <HowTo title={t('Connect an AI coach')}>
      <ol>
        <li>{t('Add the address as a connector (MCP) in Claude, ChatGPT or another AI app.')}</li>
        <li>{t('The app sends you here: sign in and allow the connection.')}</li>
        <li>{t('Ask it, for example: "Look at my last month and plan the next four weeks."')}</li>
      </ol>
      {#if !data.https}<p class="muted">{t('AI apps on the web need an https address reachable from the internet, for example through Tailscale Funnel or a proxy.')}</p>{/if}
      <p class="muted">{t('A program on a computer (Claude Code, Gemini CLI, Codex) uses a token instead: create one below.')}</p>
    </HowTo>
  </div>
  <div class="copyrow"><code>{data.address}</code><button class="btn btn-sm" type="button" onclick={() => copy(data.address)}>{t('Copy')}</button></div>
</section>

<section class="card">
  <h2>{t('Token for a program on a computer')}</h2>
  <form method="POST" action="?/token" use:enhance class="form">
    <label class="field">{t('Name')}<input name="name" placeholder={t('e.g. Claude Code on the laptop')} maxlength="60" required /></label>
    <label class="check"><input type="checkbox" name="write" /> {t('May change plans and workouts')}</label>
    {#if f?.error}<p class="error" role="alert">{f.error}</p>{/if}
    <div><button class="btn">{t('Create a token')}</button></div>
  </form>
  {#if f?.token}
    <div class="new">
      <p>{t('Copy it now: it is shown only once.')}</p>
      <div class="copyrow"><code>{f.token}</code><button class="btn btn-sm" type="button" onclick={() => copy(f.token!)}>{t('Copy')}</button></div>
      <p class="muted">{t('Claude Code:')}</p>
      <div class="copyrow"><code>{claudeCode}</code><button class="btn btn-sm" type="button" onclick={() => copy(claudeCode)}>{t('Copy')}</button></div>
    </div>
  {/if}
</section>

<section class="card">
  <h2>{t('Connections')}</h2>
  {#if !data.connections.length}
    <p class="muted">{t('No AI is connected yet.')}</p>
  {:else}
    <table class="table">
      <thead><tr><th>{t('Name')}</th><th>{t('Access')}</th><th>{t('Last used')}</th><th></th></tr></thead>
      <tbody>
        {#each data.connections as c (c.id)}
          <tr>
            <td>{c.name}{#if c.hint}<span class="muted"> ··{c.hint}</span>{/if}</td>
            <td>{c.canWrite ? t('reads and changes') : t('reads')}</td>
            <td>{when(c.lastUsedAt)}</td>
            <td class="r"><form method="POST" action="?/remove" use:enhance><input type="hidden" name="id" value={c.id} /><button class="btn btn-sm">{t('Remove')}</button></form></td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

{#if data.calls.length}
  <section class="card">
    <h2>{t('What the AI did')}</h2>
    <table class="table">
      <thead><tr><th>{t('When')}</th><th>{t('Who')}</th><th>{t('Tool')}</th></tr></thead>
      <tbody>
        {#each data.calls as c, i (i)}
          <tr><td>{when(c.at)}</td><td>{c.client}</td><td><code>{c.tool}</code>{#if !c.ok} <span class="error">{c.error}</span>{/if}</td></tr>
        {/each}
      </tbody>
    </table>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: var(--space-3);
  }
  .headrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .copyrow {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-width: 0;
  }
  .copyrow code {
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    white-space: nowrap;
    padding: 8px 10px;
  }
  .form {
    display: grid;
    gap: var(--space-3);
    max-width: 420px;
  }
  .new {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-sm);
    background: #e8e9ff;
  }
  .table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-md);
  }
  .table :is(th, td) {
    text-align: left;
    padding: 8px 8px 8px 0;
    border-bottom: 1px solid var(--sep);
  }
  .table th {
    color: var(--ink-2);
    font-weight: 500;
    font-size: var(--text-sm);
  }
  .r {
    text-align: right;
  }
</style>
