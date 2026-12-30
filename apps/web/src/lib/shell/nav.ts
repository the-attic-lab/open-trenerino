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
  /** Its views, listed under it in the menu of a computer while it is open. */
  views?: View[];
}

export interface View {
  href: string;
  label: string;
  /** Is this the open view? (path and query of the page) */
  on: (path: string, q: { get(name: string): string | null }) => boolean;
}

export const PLACES: Place[] = [
  { href: '/', label: 'Today', icon: 'home', under: /^\/workout\//, phone: true },
  {
    href: '/calendar',
    label: 'Calendar',
    icon: 'calendar',
    phone: true,
    views: [
      { href: '/calendar?view=week', label: 'Week', on: (p, q) => p === '/calendar' && q.get('view') !== 'month' },
      { href: '/calendar?view=month', label: 'Month', on: (p, q) => p === '/calendar' && q.get('view') === 'month' }
    ]
  },
  { href: '/plans', label: 'Plans', icon: 'plan', under: /^\/plans\// },
  {
    href: '/exercises',
    label: 'Exercises',
    icon: 'training',
    under: /^\/exercises\//,
    views: [
      { href: '/exercises', label: 'Library', on: (p) => p === '/exercises' },
      { href: '/exercises/muscles', label: 'Muscles', on: (p) => p === '/exercises/muscles' }
    ]
  },
  {
    href: '/activities',
    label: 'Activities',
    icon: 'run',
    under: /^\/activities\//,
    phone: true,
    views: [
      { href: '/activities', label: 'All', on: (p, q) => p === '/activities' && !q.get('kind') },
      { href: '/activities?kind=running', label: 'Running', on: (p, q) => p === '/activities' && q.get('kind') === 'running' },
      { href: '/activities?kind=other', label: 'Other', on: (p, q) => p === '/activities' && q.get('kind') === 'other' },
      { href: '/activities/years', label: 'Years', on: (p) => p.startsWith('/activities/years') }
    ]
  },
  {
    href: '/health',
    label: 'Health',
    icon: 'health',
    under: /^\/health\//,
    phone: true,
    views: [
      { href: '/health', label: 'Overview', on: (p) => p === '/health' },
      { href: '/health/profile', label: 'Garmin profile', on: (p) => p === '/health/profile' }
    ]
  }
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
