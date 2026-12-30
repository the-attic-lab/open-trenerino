/** RFC 8414 metadata of the OAuth server that issues the MCP server's tokens. */
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { authServerMetadata, mcpBase, publicBase } from '#lib/mcp/oauth.ts';

export const GET: RequestHandler = ({ url }) =>
  json(authServerMetadata(mcpBase(url), publicBase(url)), { headers: { 'access-control-allow-origin': '*' } });
