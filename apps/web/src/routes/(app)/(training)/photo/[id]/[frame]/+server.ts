/** GET /photo/<Free Exercise DB id>/<0|1>: a picture for an own exercise, kept after the first fetch. */
import { error } from '#lib/kit/index.ts';
import { handlerWithCtx } from '#lib/server/ctx.ts';
import { picture } from '#lib/training/photos.server.ts';

export const GET = handlerWithCtx(async ({ params }, ctx) => {
  const frame = params.frame === '1' ? 1 : params.frame === '0' ? 0 : null;
  if (frame === null || !params.id) throw error(404, 'Not found');
  const pic = await ctx.db((sql) => picture(sql, ctx.userId, params.id!, frame));
  if (!pic) throw error(404, 'No such photo');
  return new Response(pic.bytes as BodyInit, {
    headers: { 'content-type': pic.mime, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' }
  });
});
