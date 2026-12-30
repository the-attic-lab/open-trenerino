<script lang="ts">
  import { enhance, useT } from '#lib/ui/index.ts';
  let { data, form: f } = $props();
  const t = useT();
  const form = $derived(f as { error?: string; email?: string; name?: string } | null);
</script>

<svelte:head><title>{t('Sign in')}</title></svelte:head>

<h1>{t('Sign in')}</h1>
<form method="POST" use:enhance>
  <label class="field">{t('E-mail')}<input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} /></label>
  <label class="field">{t('Password')}<input name="password" type="password" autocomplete="current-password" required /></label>
  {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
  <button class="btn-primary btn-block">{t('Sign in')}</button>
</form>
{#if data.signup}<p class="muted"><a href="/signup">{t('Create an account')}</a></p>{/if}
