<script lang="ts">
  /** Settings of the whole server: whether anyone may create an account. */
  import { enhance, useT } from '#lib/ui/index.ts';
  let { data } = $props();
  const t = useT();
</script>

<section class="card">
  <h2>{t('Sign-up')}</h2>
  <form method="POST" action="?/signup" use:enhance={() => async ({ update }) => update({ reset: false })} class="form">
    <label class="check"><input type="checkbox" name="open" checked={data.signup} onchange={(e) => e.currentTarget.form?.requestSubmit()} /> {t('Allow sign-up')}</label>
    <p class="muted small">{t('Off: new people join only by an invitation from Household. On: anyone who can open this address can create an account.')}</p>
  </form>
</section>

<style>
  .check {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap);
    font-weight: 500;
  }
  h2 {
    margin: 0 0 var(--space-3);
  }
  p {
    margin: 0;
  }
</style>
