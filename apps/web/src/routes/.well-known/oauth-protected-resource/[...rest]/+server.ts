/** RFC 9728 metadata of the MCP server: /.well-known/oauth-protected-resource[/mcp]. */
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { publicBase, resourceMetadata } from '#lib/mcp/oauth.ts';

export const GET: RequestHandler = ({ url }) =>
  json(resourceMetadata(publicBase(url)), { headers: { 'access-control-allow-origin': '*' } });
