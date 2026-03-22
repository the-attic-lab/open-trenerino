<script lang="ts">
  /** Training's screens wear its own parts too (lib/training/gym.css, every rule under .gym). */
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<div class="gym">
  {@render children()}
</div>
