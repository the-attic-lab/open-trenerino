<script lang="ts">
  /** The mascot: a penguin with a dumbbell. Empty states, the sign-in page and the error pages only. */
  import src from './penguin.svg';
  let { size = 88, label = '' }: { size?: number; label?: string } = $props();
</script>

<img {src} width={size} height={Math.round(size * 0.906)} alt={label} aria-hidden={label ? undefined : 'true'} />
