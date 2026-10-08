/**
 * Tools for the AI coach, served by the MCP server (lib/mcp) as `training__<tool>` and `health__<tool>`.
 * Each tool runs as the person whose token or connection called it.
 */
import { error } from '@sveltejs/kit';
import { contextFor } from '../ctx';
import { checkArguments } from '#lib/tools/args.ts';
import { infoOf, jsonSafe, validTools, type ExtTool, type ToolInfo } from '#lib/tools/tool.ts';
import { tools as trainingTools } from './training';
import { tools as healthTools } from './health';

export interface ToolGroup {
  id: string;
  name: string;
  description: string;
  tools: ToolInfo[];
}

const GROUPS: { id: string; name: string; description: string; tools: ExtTool[] }[] = [
  {
    id: 'training',
    name: 'Training',
    description:
      'Training plans (one active), workouts on days made of items (a run, exercises from the library with sets, the sauna), templates, the exercise library, and the log of what was done.',
    tools: validTools(trainingTools)
  },
  {
    id: 'health',
    name: 'Health',
    description:
      'Data synced from Garmin, Strava and Withings: sleep, HRV, readiness, Body Battery, activities with laps and streams, weight, the Garmin profile and zones; and writes back to them (workouts on the watch, titles, weigh-ins).',
    tools: validTools(healthTools)
  }
];

export function listGroups(): ToolGroup[] {
  return GROUPS.map((g) => ({ id: g.id, name: g.name, description: g.description, tools: g.tools.map(infoOf) }));
}

export async function callTool(groupId: string, name: string, args: unknown, userId: string, lang: string): Promise<unknown> {
  const tool = GROUPS.find((g) => g.id === groupId)?.tools.find((t) => t.name === name);
  if (!tool) throw error(404, `unknown tool ${groupId}__${name}`);
  const a = args && typeof args === 'object' && !Array.isArray(args) ? (args as Record<string, unknown>) : {};
  checkArguments(`${groupId}__${name}`, tool.input, a);
  return jsonSafe(await tool.run(a, contextFor(userId, lang)));
}
