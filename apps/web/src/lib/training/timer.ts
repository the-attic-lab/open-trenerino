/** The workout timer's clock face; the component (`ui/SetTimer.svelte`) keeps the clock. */
export const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
