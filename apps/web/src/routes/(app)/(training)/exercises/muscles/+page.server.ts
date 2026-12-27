/** The muscle map on a page of its own: every muscle with what it is and the exercises that train it. */
import { withCtx } from '#lib/server/ctx.ts';
import { fullLibrary } from '#lib/training/db.server.ts';

export const load = withCtx(async (_event, ctx) => ({
  library: (await ctx.db((sql) => fullLibrary(sql, ctx.userId))).map((e) => ({ id: e.id, name: e.name, muscles: e.muscles ?? [], also: e.also ?? [] }))
}));
