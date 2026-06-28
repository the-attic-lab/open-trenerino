<script lang="ts">
  import { enhance, useT } from '#lib/ui/index.ts';
  let { data, form } = $props();
  const t = useT();
</script>

<section class="card">
  <h2>{t('Account')}</h2>
  <form method="POST" action="?/profile" use:enhance class="form">
    <label class="field">{t('Your name')}<input name="name" value={data.account.name} required maxlength="60" /></label>
    <label class="field">{t('Language')}
      <select name="language">
        {#each data.languages as l (l.code)}<option value={l.code} selected={l.code === data.account.language}>{l.name}</option>{/each}
      </select>
    </label>
    <p class="muted">{data.account.email}</p>
    {#if form?.profileError}<p class="error" role="alert">{form.profileError}</p>{/if}
    <div class="row"><button class="btn-primary">{form?.profileSaved ? t('Saved') : t('Save')}</button></div>
  </form>
</section>

<section class="card">
  <h2>{t('Password')}</h2>
  <form method="POST" action="?/password" use:enhance class="form">
    <label class="field">{t('Current password')}<input name="current" type="password" autocomplete="current-password" required /></label>
    <label class="field">{t('New password')}<input name="next" type="password" autocomplete="new-password" minlength="10" required /></label>
    {#if form?.passwordError}<p class="error" role="alert">{form.passwordError}</p>{/if}
    {#if form?.passwordSaved}<p role="status">{t('Password changed. Other devices are signed out.')}</p>{/if}
    <div class="row"><button class="btn">{t('Change the password')}</button></div>
  </form>
</section>

<form method="POST" action="/signout"><button class="btn">{t('Sign out')}</button></form>

<style>
  .form {
    display: grid;
    gap: var(--space-4);
    margin-top: var(--space-4);
  }
  .row {
    display: flex;
    gap: var(--space-3);
  }
</style>
