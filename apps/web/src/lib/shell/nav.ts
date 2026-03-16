/** The menu: one flat list of places, the same on a computer (left) and a phone (bottom, the rest under More). */
export interface Place {
  href: string;
  /** English; translated where it is drawn. */
  label: string;
  icon: string;
  /** Other addresses that belong to it. */
  under?: RegExp;
  /** In the bottom menu of a phone; the others are under More. */
  phone?: boolean;
}

export const PLACES: Place[] = [
  { href: '/', label: 'Today', icon: 'home', under: /^\/workout\//, phone: true },
  { href: '/calendar', label: 'Calendar', icon: 'calendar', phone: true },
  { href: '/plans', label: 'Plans', icon: 'plan', under: /^\/plans\// },
  { href: '/exercises', label: 'Exercises', icon: 'training' },
  { href: '/activities', label: 'Activities', icon: 'run', under: /^\/activities\//, phone: true },
  { href: '/health', label: 'Health', icon: 'health', under: /^\/health\//, phone: true }
];

export const SETTINGS: Place = { href: '/settings', label: 'Settings', icon: 'settings', under: /^\/settings\// };

export function placeOf(path: string): Place | undefined {
  return [...PLACES, SETTINGS].find((p) => p.href === path || p.under?.test(path));
}

/** The three states of the menu of a computer, switched by the icon on the band and kept in this browser. */
export type MenuState = 'full' | 'icons' | 'hidden';
export const MENU_COOKIE = 'otr_menu';
export const nextMenu = (s: MenuState): MenuState => (s === 'full' ? 'icons' : s === 'icons' ? 'hidden' : 'full');
export const isMenuState = (v: unknown): v is MenuState => v === 'full' || v === 'icons' || v === 'hidden';
