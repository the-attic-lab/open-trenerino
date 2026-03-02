<script lang="ts">
  import { enhance, useT } from '#lib/ui/index.ts';
  let { form: f, data } = $props();
  const t = useT();
  const form = $derived(f as { error?: string; email?: string; name?: string } | null);
  const invited = $derived(!!(data as { invited?: boolean }).invited);
</script>

<svelte:head><title>{t('Create an account')}</title></svelte:head>

<h1>{t('Create an account')}</h1>
<form method="POST" use:enhance>
  <label class="field">{t('Your name')}<input name="name" autocomplete="given-name" required maxlength="60" value={form?.name ?? ''} /></label>
  <label class="field">{t('E-mail')}<input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} /></label>
  <label class="field">{t('Password')}<input name="password" type="password" autocomplete="new-password" required minlength="10" /></label>
  {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
  <button class="btn-primary btn-block">{invited ? t('Join') : t('Create an account')}</button>
</form>
