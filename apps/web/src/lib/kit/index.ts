/**
 * What the screens, the tools for the AI and the server helpers of training and health share: the request
 * context (whose data, the language, the database), SvelteKit's helpers and the day helpers.
 */
import type { RequestEvent, ServerLoadEvent } from '@sveltejs/kit';
import type { TransactionSql } from 'postgres';
import type { Translate } from '#lib/i18n/translate.ts';

export type { Translate };
export { error, fail, json, redirect } from '@sveltejs/kit';
/** Calendar days in the household's time zone (never toISOString().slice(0, 10), which is UTC's day). */
export { dayIn, todayIn, instantIn, offsetIn } from '#lib/dates.ts';
/** English without a dictionary, for tests and pure helpers. */
export { EN } from '#lib/i18n/translate.ts';
export { byteTicks, niceTicks, runsOf, scaledTicks } from '#lib/charts/ticks.ts';
export { ToolError } from '#lib/tools/args.ts';
export type { ExtTool, ToolSchema } from '#lib/tools/tool.ts';
export type { ExtSources, SourceAction, SourceActionInput, SourceFact, SourceState, SourceStatus, SourceSync, SyncState } from './sources';
export type { CalendarEntry, CalendarRange, ExtCalendar } from './calendar';
export type { ExtTile, TileData, TileKpi, TileListItem, TilePoint, TileSeries, TileSize, TileTone } from './tiles';

/** A Postgres client inside one transaction. */
export type Sql = TransactionSql;

/** Whose data a request works on, in which language. Built per request (lib/server/ctx.ts). */
export interface ExtensionContext {
  /** The person signed in (or the owner of an AI token). Every table is filtered by this. */
  userId: string;
  /** Language of the page: en, pl. */
  lang: string;
  t: Translate;
  /** One transaction per call. */
  db<T>(fn: (sql: Sql) => Promise<T>): Promise<T>;
  /** Small settings of this person (app.user_settings). */
  kv: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
  };
}
export type Ctx = ExtensionContext;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ExtLoad<T = any> = (event: ServerLoadEvent, ctx: ExtensionContext) => T | Promise<T>;
export type ExtAction = (event: RequestEvent, ctx: ExtensionContext) => unknown;
export type ExtActions = Record<string, ExtAction>;
export type ExtHandler = (event: RequestEvent, ctx: ExtensionContext) => Response | Promise<Response>;

/** Page data type from a load: `let { data }: { data: DataOf<typeof load> } = $props();` */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DataOf<L extends (...args: any[]) => any> = Awaited<ReturnType<L>>;
