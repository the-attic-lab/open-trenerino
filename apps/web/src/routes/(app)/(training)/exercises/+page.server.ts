import { actionsWithCtx, withCtx } from '#lib/server/ctx.ts';
import { fail, redirect, todayIn } from '#lib/kit/index.ts';
import { deleteCustomEntry, doneWorkouts, fullLibrary, saveCustomEntry } from '#lib/training/db.server.ts';
import { MUSCLES } from '#lib/training/library.ts';
import { CARDIO_SPORTS, UNITS, type Unit } from '#lib/training/model.ts';
import { isPhoto } from '#lib/training/photos.ts';
import { keepPhoto } from '#lib/training/photos.server.ts';
import { startWorkout } from '#lib/training/start.server.ts';

/** The library, as the gym log's: pictures, muscles, how to, what to avoid, your progress; your own entries. */
export const load = withCtx(async (_event, ctx) => {
  const p = ctx.userId;
  const [library, history] = await ctx.db((sql) => Promise.all([fullLibrary(sql, p), doneWorkouts(sql, p, 300)]));
  return { library, history };
});

export const actions = actionsWithCtx({
  save: async ({ request }, ctx) => {
    const f = await request.formData();
    const get = (k: string) => String(f.get(k) ?? '').trim();
    const name = get('name');
    if (!name || name.length > 80) return fail(400, { error: ctx.t('Give it a name.') });
    const kind = get('kind') === 'cardio' ? 'cardio' : 'exercise';
    const id = await ctx.db((sql) =>
      saveCustomEntry(sql, ctx.userId, {
        id: get('id') || undefined,
        name,
        kind,
        sport: (CARDIO_SPORTS as readonly string[]).includes(get('sport')) ? get('sport') : 'other',
        unit: UNITS.includes(get('unit') as Unit) ? (get('unit') as Unit) : 'reps',
        muscles: f.getAll('muscles').map(String).filter((m) => m in MUSCLES),
        description: get('description').slice(0, 2000),
        cautions: get('cautions').split('\n'),
        photo: kind === 'exercise' && isPhoto(get('photo')) ? get('photo') : null
      })
    );
    const photo = get('photo');
    if (kind === 'exercise' && isPhoto(photo)) await ctx.db((sql) => keepPhoto(sql, ctx.userId, photo));
    return { saved: id };
  },
  remove: async ({ request }, ctx) => {
    const id = String((await request.formData()).get('id') ?? '');
    await ctx.db((sql) => deleteCustomEntry(sql, ctx.userId, id));
    return { removed: id };
  },
  /** "Start a workout with this exercise". */
  start: async ({ request }, ctx) => {
    const id = String((await request.formData()).get('id') ?? '');
    const sid = await ctx.db((sql) => startWorkout(sql, ctx.userId, todayIn(), { from: 'entry', id }));
    if (!sid) return fail(404, { error: ctx.t('It is not there any more.') });
    throw redirect(303, `/workout/${sid}`);
  }
});
