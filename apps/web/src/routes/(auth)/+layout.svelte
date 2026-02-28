<script lang="ts">
  /** Signing in and up: the neon on the side of a computer, the form on a white card. A phone shows no side. */
  import type { Snippet } from 'svelte';
  import Logo from '#lib/shell/Logo.svelte';
  import Penguin from '#lib/Penguin.svelte';
  let { children }: { children: Snippet } = $props();
</script>

<div class="auth">
  <aside aria-hidden="true"><Logo light size={32} /><div class="pip"><Penguin size={180} /></div></aside>
  <main>
    <div class="logo"><Logo size={30} /></div>
    {@render children()}
  </main>
</div>

<style>
  .auth {
    min-height: 100dvh;
    display: grid;
  }
  aside {
    display: none;
  }
  main {
    display: grid;
    align-content: center;
    gap: var(--space-5);
    width: min(400px, 100%);
    margin: 0 auto;
    padding: var(--space-6) var(--space-4);
  }
  main :global(form) {
    display: grid;
    gap: var(--space-4);
  }
  @media (min-width: 900px) {
    .auth {
      grid-template-columns: minmax(360px, 44%) 1fr;
    }
    aside {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: var(--space-6);
      background: var(--neon);
    }
    .pip {
      align-self: center;
      margin-bottom: 18vh;
    }
    .logo {
      display: none;
    }
  }
</style>
