<script lang="ts">
  import { enhance, useT } from '#lib/ui/index.ts';
  let { data, form } = $props();
  const t = useT();
  const link = $derived((form as { link?: string } | null)?.link);
</script>

<section class="card">
  <h2>{t('Invite someone')}</h2>
  <p class="muted">{t('The link makes one account and works for {n} days.', { n: data.days })}</p>
  <form method="POST" action="?/invite" use:enhance><button class="btn-primary">{t('Make an invitation link')}</button></form>
  {#if link}
    <div class="copyrow"><code>{link}</code><button class="btn btn-sm" type="button" onclick={() => navigator.clipboard?.writeText(link)}>{t('Copy')}</button></div>
  {/if}
  {#if data.invitations.length}
    <form method="POST" action="?/cancel" use:enhance>
      <span class="muted">{t.n(data.invitations.length, '{n} link waiting', '{n} links waiting')}</span>
      <button class="btn-plain">{t('Cancel them')}</button>
    </form>
  {/if}
</section>

<section class="card">
  <h2>{t('People')}</h2>
  <ul class="people">
    {#each data.users as u (u.id)}
      <li>
        <span class="who"><b>{u.name}</b><span class="muted">{u.email}{u.role === 'admin' ? ` · ${t('administrator')}` : ''}</span></span>
        {#if u.id !== data.me}
          <form method="POST" action={u.disabled ? '?/enable' : '?/disable'} use:enhance>
            <input type="hidden" name="id" value={u.id} />
            <button class="btn btn-sm">{u.disabled ? t('Give access back') : t('Withdraw access')}</button>
          </form>
        {/if}
      </li>
    {/each}
  </ul>
</section>

<style>
  section {
    display: grid;
    gap: var(--space-3);
  }
  .copyrow {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
  .copyrow code {
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    white-space: nowrap;
    padding: 8px 10px;
  }
  .people {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .people li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    border-bottom: 1px solid var(--sep);
  }
  .people li:last-child {
    border-bottom: 0;
  }
  .who {
    flex: 1;
    display: grid;
  }
  .who b {
    font-weight: 500;
  }
</style>
