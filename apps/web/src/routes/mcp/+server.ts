/** The MCP server: lib/mcp/handler.server.ts. */
import type { RequestHandler } from './$types';
import { handleMcp, notOffered } from '#lib/mcp/handler.server.ts';

export const POST: RequestHandler = ({ request, url }) => handleMcp(request, url);
export const GET: RequestHandler = ({ request, url }) => notOffered(request, url);
export const DELETE: RequestHandler = ({ request, url }) => notOffered(request, url);
