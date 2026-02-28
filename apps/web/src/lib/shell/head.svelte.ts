/**
 * What the band at the top shows for the open screen: its title, the open view, and the way back. A screen sets
 * it through PageHead; the shell draws the band, which on a computer runs over the whole width, above the menu.
 */
import { getContext, setContext } from 'svelte';

export class Head {
  title = $state('');
  view = $state('');
  sub = $state('');
  back = $state<{ href: string; label: string } | null>(null);
}

const KEY = Symbol('head');
export const provideHead = (h: Head) => setContext(KEY, h);
export const useHead = (): Head | undefined => getContext<Head | undefined>(KEY);
