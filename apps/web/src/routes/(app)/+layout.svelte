<script lang="ts">
  /**
   * The shell of a signed-in person. A computer: the 64px neon band over the whole width (the menu icon, the logo
   * above the menu, the title of the screen and its open view), the menu on the left in one of three states, the
   * screen beside it. A phone: the band scrolls away with the screen, the menu is the glass bar at the bottom with
   * the rest under More. Every screen sets its title through PageHead.
   */
  import { setContext, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import '#lib/training/gym.css';
  import { OWN_PHOTOS } from '#lib/training/gym.ts';
  import { Icon, Sheet, useT } from '#lib/ui/index.ts';
  import PullRefresh from '#lib/ui/PullRefresh.svelte';
  import Logo from '#lib/shell/Logo.svelte';
  import { Head, provideHead } from '#lib/shell/head.svelte.ts';
  import { MENU_COOKIE, nextMenu, PLACES, SETTINGS, placeOf, type MenuState } from '#lib/shell/nav.ts';
  import { REPOSITORY } from '#lib/brand.ts';

  let { data, children }: { data: { user: { name: string; role: string }; ownPhotos?: Record<string, string>; menu: MenuState; version: string }; children: Snippet } = $props();
  const t = useT();
  setContext(OWN_PHOTOS, () => data.ownPhotos ?? {});
  const head = new Head();
  provideHead(head);

  // svelte-ignore state_referenced_locally
  let menu = $state<MenuState>(data.menu);
  const toggle = () => {
    menu = nextMenu(menu);
    document.cookie = `${MENU_COOKIE}=${menu}; path=/; max-age=31536000; samesite=lax`;
  };
  const MENU_LABEL: Record<MenuState, string> = { full: 'Show icons only', icons: 'Hide the menu', hidden: 'Show the menu' };

  const here = $derived(placeOf(page.url.pathname));
  const phone = PLACES.filter((p) => p.phone);
  const rest = PLACES.filter((p) => !p.phone);
  const inMore = $derived(!!here && !phone.includes(here));
  let more = $state(false);
  $effect(() => {
    page.url.pathname;
    more = false;
  });
  const initial = $derived(data.user.name.trim().slice(0, 1).toUpperCase());
  const repo = REPOSITORY.replace(/^https:\/\//, '');
</script>


<svelte:head><title>{head.title ? `${head.title} · ` : ''}OpenTrenerino</title></svelte:head>

<PullRefresh />
<a class="skip" href="#main">{t('Skip to content')}</a>
<div class="shell" data-menu={menu}>
  <header class="band">
    <button type="button" class="menu-btn" onclick={toggle} aria-label={t(MENU_LABEL[menu])} title={t(MENU_LABEL[menu])}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
        <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
        {#if menu !== 'hidden'}<path d={menu === 'full' ? 'M9.5 5v14' : 'M7 5v14'} />{/if}
      </svg>
    </button>
    <a class="brand" href="/" aria-label="OpenTrenerino"><Logo light size={28} /></a>
    <div class="title">
      {#if head.back}
        <a class="back" href={head.back.href}><Icon name="back" size={16} /><span>{head.back.label}</span></a>
      {/if}
      <div class="line">
        <h1 title={head.title}>{head.title}{#if head.view}<span class="view">{` / ${head.view}`}</span>{/if}</h1>
        {#if head.sub}<p class="sub">{head.sub}</p>{/if}
      </div>
    </div>
  </header>

  <nav class="side" aria-label={t('Menu')}>
    <ul>
      {#each PLACES as p (p.href)}
        <li>
          <a href={p.href} aria-current={here === p ? 'page' : undefined} title={menu === 'icons' ? t(p.label) : undefined}>
            <Icon name={p.icon} size={20} /><span class="name">{t(p.label)}</span>
          </a>
          {#if here === p && p.views && menu === 'full'}
            <ul class="sub">
              {#each p.views as v (v.href)}
                <li><a href={v.href} aria-current={v.on(page.url.pathname, page.url.searchParams) ? 'true' : undefined}>{t(v.label)}</a></li>
              {/each}
            </ul>
          {/if}
        </li>
      {/each}
    </ul>
    <div class="person">
      <a href={SETTINGS.href} aria-current={here === SETTINGS ? 'page' : undefined} title={menu === 'icons' ? t('Settings') : undefined}>
        <span class="avatar" aria-hidden="true">{initial}</span>
        <span class="name who"><span>{data.user.name}</span><span class="what">{t('Settings')}</span></span>
      </a>
    </div>
  </nav>

  <main id="main" tabindex="-1">
    {@render children()}
    <footer class="foot"><a href={REPOSITORY} rel="noreferrer" target="_blank">{repo}</a> @ {data.version}</footer>
  </main>
</div>

<nav class="tabbar" aria-label={t('Menu')}>
  {#each phone as p (p.href)}
    <a href={p.href} aria-current={here === p ? 'page' : undefined}><Icon name={p.icon} size={24} /><span>{t(p.label)}</span></a>
  {/each}
  <button type="button" class="rest" aria-current={inMore ? 'page' : undefined} aria-expanded={more} aria-label={t('More')} onclick={() => (more = true)}>
    <span class="dot"><Icon name="more" size={22} /></span>
  </button>
</nav>

{#if more}
  <Sheet title={t('More')} onclose={() => (more = false)}>
    <div class="list-group">
      {#each rest as p (p.href)}
        <a class="list-row" href={p.href}>
          <span class="list-icon"><Icon name={p.icon} size={18} /></span>
          <span class="list-text"><span class="list-title">{t(p.label)}</span></span>
        </a>
      {/each}
      <a class="list-row" href="/settings">
        <span class="list-icon"><Icon name="settings" size={18} /></span>
        <span class="list-text"><span class="list-title">{t('Settings')}</span><span class="list-sub">{data.user.name}</span></span>
      </a>
    </div>
  </Sheet>
{/if}

<style>
  .skip {
    position: absolute;
    left: -9999px;
  }
  .skip:focus {
    left: var(--space-3);
    top: var(--space-3);
    z-index: 100;
    padding: var(--space-2) var(--space-3);
    background: var(--surface);
    border-radius: var(--radius-sm);
  }

  /* ---------- A phone first ---------- */
  .shell {
    --pad: var(--space-4);
    min-height: 100dvh;
  }
  .band {
    display: grid;
    grid-template-columns: 1fr;
    padding: calc(env(safe-area-inset-top, 0px) + var(--space-4)) var(--pad) var(--space-5);
    background: var(--neon-header);
    color: var(--on-neon);
  }
  .menu-btn,
  .brand {
    display: none;
  }
  .title {
    min-width: 0;
    max-width: 74cqi;
  }
  .band {
    container-type: inline-size;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: var(--tap);
    margin: calc(-1 * var(--space-3)) 0 0 -4px;
    color: var(--on-neon-2);
    font-size: var(--text-md);
    text-decoration: none;
  }
  h1 {
    margin: 0;
    color: var(--on-neon);
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow-wrap: anywhere;
  }
  .view {
    color: var(--on-neon-2);
    font-weight: 400;
  }
  /* A phone has the views right under the band: the title alone is enough. */
  @media (max-width: 960px) {
    .view {
      display: none;
    }
  }
  .sub {
    margin: var(--space-1) 0 0;
    color: var(--on-neon-2);
    font-size: var(--text-md);
  }
  .side {
    display: none;
  }
  main {
    min-width: 0;
    padding: var(--space-5) var(--pad) calc(104px + env(safe-area-inset-bottom, 0px));
    outline: none;
  }
  .foot {
    margin-top: var(--space-7);
    color: var(--ink-3);
    font-size: var(--text-xs);
  }
  .foot a {
    color: inherit;
  }

  .tabbar {
    position: fixed;
    left: max(12px, env(safe-area-inset-left, 0px));
    right: max(12px, env(safe-area-inset-right, 0px));
    bottom: max(8px, env(safe-area-inset-bottom, 0px) - 10px);
    z-index: 30;
    max-width: 520px;
    margin: 0 auto;
    display: flex;
    gap: 2px;
    height: 64px;
    padding: 5px;
    border-radius: var(--radius-lg);
    background: rgb(255 255 255 / 0.62);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow:
      inset 0 2px 5px rgb(255 255 255 / 0.9),
      var(--glass-shadow);
  }
  .tabbar > a {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border-radius: 12px;
    color: var(--ink-2);
    font-size: 0.6563rem;
    font-weight: 500;
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
  }
  .tabbar > a > span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tabbar > a[aria-current='page'] {
    color: var(--ink);
    background: rgb(255 255 255 / 0.85);
  }
  .tabbar > a[aria-current='page'] :global(svg) {
    color: var(--accent);
  }
  .rest {
    flex: none;
    display: grid;
    place-items: center;
    width: 56px;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .rest .dot {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--accent-fill);
    color: #fff;
  }
  .rest[aria-current='page'] .dot {
    box-shadow: 0 0 0 3px var(--accent-tint);
  }
  :global(html[data-focus]) .tabbar {
    display: none;
  }
  :global(html[data-focus]) main {
    padding-bottom: var(--space-6);
  }

  /* ---------- A computer ---------- */
  @media (min-width: 961px) {
    .shell {
      --pad: var(--space-6);
      --side: 232px;
      display: grid;
      grid-template-columns: var(--side) minmax(0, 1fr);
      grid-template-rows: 64px 1fr;
    }
    .shell[data-menu='icons'] {
      --side: 70px;
    }
    .shell[data-menu='hidden'] {
      --side: 0px;
    }
    .band {
      position: sticky;
      top: 0;
      z-index: 20;
      grid-column: 1 / -1;
      grid-template-columns: 54px 178px minmax(0, 1fr);
      align-items: center;
      height: 64px;
      padding: 0 var(--pad) 0 8px;
    }
    .menu-btn {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: var(--on-neon);
      cursor: pointer;
    }
    .menu-btn:hover {
      background: var(--glass-dark);
    }
    .brand {
      display: flex;
      justify-content: center;
      text-decoration: none;
    }
    /* The way back over the title, both centred in the band; the details after the title, on one line. */
    .title {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 0;
      padding-left: var(--space-6);
      max-width: none;
    }
    .line {
      display: flex;
      align-items: baseline;
      gap: var(--space-3);
      min-width: 0;
    }
    .back {
      align-self: flex-start;
      margin: 0 0 1px -3px;
      min-height: 0;
      font-size: var(--text-sm);
      line-height: 1.2;
    }
    .back:hover {
      color: var(--on-neon);
    }
    h1 {
      font-size: var(--text-lg);
      line-height: 1.3;
      -webkit-line-clamp: 1;
      line-clamp: 1;
      flex: 0 1 auto;
    }
    .sub {
      flex: 0 1 auto;
      min-width: 0;
      margin: 0;
      color: var(--on-neon);
      opacity: 0.85;
      font-size: var(--text-sm);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .side {
      position: sticky;
      top: 64px;
      height: calc(100dvh - 64px);
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      padding: var(--space-3);
      background: #e9eef8;
      border-right: 1px solid #d3ddeb;
      overflow: hidden auto;
    }
    .shell[data-menu='hidden'] .side {
      display: none;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 2px;
    }
    .side a {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      min-height: 40px;
      padding: 0 var(--space-3);
      border-radius: var(--radius-sm);
      color: var(--ink);
      text-decoration: none;
      font-size: var(--text-base);
      white-space: nowrap;
    }
    .side a :global(svg) {
      color: var(--ink-2);
    }
    .side a:hover {
      background: rgb(255 255 255 / 0.75);
    }
    .side a[aria-current='page'] {
      background: var(--surface);
      font-weight: 500;
      box-shadow: 0 0 0 1px #d3ddeb;
    }
    .side a[aria-current='page'] :global(svg) {
      color: var(--accent);
    }
    /* The views of the open place, under it. */
    .sub {
      gap: 0;
      margin: 2px 0 6px;
      padding-left: 34px;
    }
    .side .sub a {
      min-height: 34px;
      padding: 0 var(--space-3);
      color: var(--ink-2);
      font-size: var(--text-md);
    }
    .side .sub a[aria-current='true'] {
      color: var(--ink);
      font-weight: 500;
      background: rgb(255 255 255 / 0.6);
    }
    .shell[data-menu='icons'] .name {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .shell[data-menu='icons'] .side a {
      justify-content: center;
      padding: 0;
    }
    .person {
      margin-top: auto;
    }
    .person a {
      min-height: 52px;
    }
    .avatar {
      display: grid;
      place-items: center;
      flex: none;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--neon-band);
      color: #fff;
      font-size: var(--text-md);
      font-weight: 500;
    }
    .who {
      display: grid;
      min-width: 0;
      line-height: 1.25;
    }
    .who > span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .what {
      color: var(--ink-2);
      font-size: var(--text-sm);
      font-weight: 400;
    }
    /* Always the second column: with the menu hidden there is no side to fill the first one. */
    main {
      grid-column: 2;
      padding: var(--space-6) var(--pad) var(--space-6);
    }
    main > :global(*:not(.foot)) {
      max-width: 1160px;
    }
    .tabbar {
      display: none !important;
    }
  }
</style>
