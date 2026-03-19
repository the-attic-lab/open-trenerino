/** The tile of Training for the overview of a day: this week, planned against done, and what is next (active plan and no plan). */
import { todayIn, type ExtTile } from '#lib/kit/index.ts';
import { sessionsIn } from '#lib/training/db.server.ts';
import { weekTile } from '#lib/training/view.ts';
import { addDays, mondayOf } from '#lib/training/model.ts';

export const tiles: ExtTile[] = [
  {
    id: 'week',
    title: 'Training this week',
    size: 'md',
    load: (ctx) =>
      ctx.db(async (sql) => {
        const today = todayIn();
        const monday = mondayOf(today);
        const list = await sessionsIn(sql, ctx.userId, monday, addDays(monday, 13), { visible: true });
        return weekTile(list, today, ctx.t);
      })
  }
];
