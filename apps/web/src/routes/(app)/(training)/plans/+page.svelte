<script lang="ts">
  import type { DataOf } from '#lib/kit/index.ts';
  import { EmptyState, enhance, Icon, PageHead, Sheet, useT } from '#lib/ui/index.ts';
  import type { load } from './+page.server';

  let { data, form }: { data: DataOf<typeof load>; form: { error?: string; created?: string } | null } = $props();
  const t = useT();
  let adding = $state(false);

  const groups = $derived([
    { state: 'active', title: t('Active'), plans: data.plans.filter((p) => p.state === 'active') },
    { state: 'waiting', title: t('Waiting'), plans: data.plans.filter((p) => p.state === 'waiting') },
    { state: 'finished', title: t('Finished'), plans: data.plans.filter((p) => p.state === 'finished') }
  ]);
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const dates = (a: string | null, b: string | null) => (a || b ? `${a ? fmt(a) : '…'} – ${b ? fmt(b) : '…'}` : '');
</script>


<PageHead title={t('Plans')}>
  {#snippet actions()}<button type="button" class="btn-primary" onclick={() => (adding = true)}><Icon name="plus" size={20} />{t('New plan')}</button>{/snippet}
</PageHead>

{#if !data.plans.length}
  <section class="card">
    <EmptyState title={t('No plan yet')}>
      <p>{t('Ask your AI coach for a plan with its workouts, or make one here.')}</p>
      <button type="button" class="btn-primary" onclick={() => (adding = true)}>{t('New plan')}</button>
    </EmptyState>
  </section>
{/if}

{#each groups as g (g.state)}
  {#if g.plans.length}
    <section class="rise" aria-labelledby="g-{g.state}">
      <div class="section-head"><h2 id="g-{g.state}">{g.title}</h2></div>
      <div class="plans">
        {#each g.plans as pl (pl.id)}
          <article class="card plancard" class:active={pl.active}>
            <div class="ptop">
              <a href="/plans/{pl.id}"><strong>{pl.name}</strong></a>
            </div>
            {#if pl.goal}<p class="muted small">{pl.goal}</p>{/if}
            <p class="small">{[dates(pl.start_day, pl.end_day), t('{done} of {n} workouts done', { done: pl.done, n: pl.sessions })].filter(Boolean).join(' · ')}</p>
            <div class="progress" aria-hidden="true"><span style:width="{pl.sessions ? Math.round((pl.done / pl.sessions) * 100) : 0}%"></span></div>
            <form method="POST" action="?/activate" use:enhance class="row">
              {#if pl.active}
                <input type="hidden" name="plan" value="" />
                <button class="btn-plain">{t('Set aside')}</button>
              {:else}
                <input type="hidden" name="plan" value={pl.id} />
                <button class="btn-tinted btn-sm">{t('Make active')}</button>
              {/if}
              <a class="btn-plain" href="/plans/{pl.id}">{t('Open')}</a>
            </form>
          </article>
        {/each}
      </div>
    </section>
  {/if}
{/each}

{#if adding}
  <Sheet title={t('New plan')} onclose={() => (adding = false)}>
    <form
      method="POST"
      action="?/create"
      class="form"
      use:enhance={() => async ({ update, result }) => {
        await update();
        if (result.type === 'success') adding = false;
      }}
    >
      <label class="wide">{t('Name')}<input name="name" required maxlength="120" placeholder={t('e.g. 10 km under 50 minutes')} /></label>
      <label class="wide">{t('Goal (optional)')}<input name="goal" maxlength="1000" /></label>
      <label>{t('From')}<input name="start_day" type="date" /></label>
      <label>{t('Until')}<input name="end_day" type="date" /></label>
      <label class="wide check"><input type="checkbox" name="active" checked={!data.plans.some((p) => p.active)} /> {t('Make it the active plan')}</label>
      {#if form?.error}<p class="error wide" role="alert">{form.error}</p>{/if}
      <div class="row wide">
        <button class="btn-primary">{t('Create')}</button>
        <button class="btn-plain" type="button" onclick={() => (adding = false)}>{t('Cancel')}</button>
      </div>
    </form>
  </Sheet>
{/if}

<style>
  section {
    margin-bottom: var(--space-5);
  }
  .plans {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: var(--space-3);
  }
  .plancard {
    display: grid;
    gap: var(--space-2);
    align-content: start;
  }
  .plancard.active {
    outline: 2px solid var(--accent);
  }
  .plancard p {
    margin: 0;
  }
  .ptop {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    align-items: baseline;
  }
  .ptop a {
    color: var(--ink);
  }
  .small {
    font-size: var(--text-sm);
  }
  .progress {
    height: 6px;
    border-radius: 3px;
    background: var(--fill-1);
    overflow: hidden;
  }
  .progress span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .row {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    flex-wrap: wrap;
  }
  .form {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }
  .form label {
    display: grid;
    gap: var(--space-1);
  }
  .form label.check {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .form .wide {
    grid-column: 1 / -1;
  }
  .error {
    color: var(--critical-ink);
  }
</style>
