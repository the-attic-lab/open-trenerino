import { actionsWithCtx, withCtx } from '#lib/server/ctx.ts';
import { fail} from '#lib/kit/index.ts';
import { insertPlan, plans, setActivePlan } from '#lib/training/db.server.ts';
import { isDay } from '#lib/training/model.ts';

/** Every plan: the active one, the waiting ones, the finished ones; a new plan. */
export const load = withCtx(async (_event, ctx) => ({ plans: await ctx.db((sql) => plans(sql, ctx.userId)) }));

export const actions = actionsWithCtx({
  create: async ({ request }, ctx) => {
    const f = await request.formData();
    const get = (k: string) => String(f.get(k) ?? '').trim();
    const name = get('name');
    const start = get('start_day');
    const end = get('end_day');
    if (!name || name.length > 120) return fail(400, { error: ctx.t('Give the plan a name.') });
    if ((start && !isDay(start)) || (end && !isDay(end)) || (start && end && end < start)) return fail(400, { error: ctx.t('Check the dates: the end comes after the start.') });
    const id = await ctx.db((sql) => insertPlan(sql, ctx.userId, { name, goal: get('goal').slice(0, 1000), start_day: start, end_day: end }, f.get('active') === 'on'));
    return { created: id };
  },
  /** Makes a plan the active one (plan id), or none (empty). */
  activate: async ({ request }, ctx) => {
    const id = String((await request.formData()).get('plan') ?? '') || null;
    if (!(await ctx.db((sql) => setActivePlan(sql, ctx.userId, id)))) return fail(404, { error: ctx.t('No such plan.') });
    return { active: id };
  }
});
