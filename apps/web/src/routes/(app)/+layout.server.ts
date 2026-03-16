import type { LayoutServerLoad } from './$types';
import { ownPhotos } from '#lib/training/db.server.ts';
import { contextFor } from '#lib/server/ctx.ts';
import { isMenuState, MENU_COOKIE } from '#lib/shell/nav.ts';

const VERSION = process.env.npm_package_version ?? '0.1.0';

/** Every screen shows pictures of own exercises too: own entry id -> its photo (lib/training/gym.ts imageOf). */
export const load: LayoutServerLoad = async ({ locals, cookies }) => {
  const user = locals.user!;
  const ctx = contextFor(user.id, locals.lang);
  const menu = cookies.get(MENU_COOKIE);
  return {
    user: { id: user.id, name: user.name, role: user.role },
    ownPhotos: await ctx.db((sql) => ownPhotos(sql, user.id)),
    menu: isMenuState(menu) ? menu : ('full' as const),
    version: VERSION
  };
};
