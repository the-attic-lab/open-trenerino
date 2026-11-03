/**
 * The tools behind /mcp: `about` (who this is, what the app holds) plus `training__<tool>` and `health__<tool>`.
 * Every call acts as the person whose token or connection made it; writes only with a write scope.
 * Every tools/call is logged in app.tool_calls (no arguments, no results).
 */
import { callTool, listGroups, type ToolGroup } from '#lib/server/tools/index.ts';
import { userById } from '#lib/server/session.ts';
import { NAME } from '#lib/brand.ts';
import { logToolCall, type Caller } from './oauth.server';
import type { McpBackend, McpTool } from './protocol';

export const SEP = '__';

/** What a caller sees: every reading tool, and the writing ones only with a write scope. */
export function visibleFor(canWrite: boolean, groups: ToolGroup[]): ToolGroup[] {
  return groups.map((g) => ({ ...g, tools: g.tools.filter((t) => canWrite || t.readOnly) })).filter((g) => g.tools.length > 0);
}

export function backendFor(caller: Caller): McpBackend {
  async function run(name: string, args: Record<string, unknown>): Promise<unknown> {
    const user = await userById(caller.userId);
    if (!user) throw new Error('this account is gone');
    const visible = visibleFor(caller.canWrite, listGroups());
    if (name === 'about') {
      return {
        app: NAME,
        person: { name: user.name },
        canWrite: caller.canWrite,
        language: user.language ?? 'en',
        timeZone: process.env.TZ ?? 'UTC',
        parts: visible.map((g) => ({ id: g.id, name: g.name, description: g.description, tools: g.tools.map((t) => t.name) }))
      };
    }
    const i = name.indexOf(SEP);
    const group = name.slice(0, i);
    const tool = name.slice(i + SEP.length);
    if (i < 1 || !visible.some((g) => g.id === group && g.tools.some((t) => t.name === tool))) throw new Error(`unknown tool ${name}`);
    return callTool(group, tool, args, user.id, user.language ?? 'en');
  }

  return {
    async listTools() {
      const tools: McpTool[] = [
        {
          name: 'about',
          title: 'Who and what',
          description:
            `The person this connection acts for, whether it may change data, their language and time zone, and the parts of ${NAME} ` +
            '(training, health) with their tools. Call it first, then each part\'s `overview`.',
          inputSchema: { type: 'object', properties: {} },
          annotations: { title: 'Who and what', readOnlyHint: true, openWorldHint: false }
        }
      ];
      for (const g of visibleFor(caller.canWrite, listGroups()))
        for (const t of g.tools)
          tools.push({
            name: `${g.id}${SEP}${t.name}`,
            title: `${g.name}: ${t.title}`,
            description: `[${g.name}] ${t.description}`,
            inputSchema: { ...t.input, type: 'object', properties: t.input.properties ?? {} },
            annotations: { title: `${g.name}: ${t.title}`, readOnlyHint: t.readOnly, destructiveHint: t.destructive, openWorldHint: false }
          });
      return tools;
    },

    async callTool(name, args) {
      const started = Date.now();
      const log = (ok: boolean, error: string | null) => logToolCall({ userId: caller.userId, client: caller.client, tool: name, ok, error, ms: Date.now() - started });
      try {
        const out = await run(name, args);
        await log(true, null);
        return out;
      } catch (e) {
        const msg = (e as { body?: { message?: string } })?.body?.message ?? (e instanceof Error ? e.message : String(e));
        await log(false, msg);
        throw e;
      }
    }
  };
}
