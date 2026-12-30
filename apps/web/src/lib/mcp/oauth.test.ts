import { describe, expect, it } from 'vitest';
import { authServerMetadata, basicAuth, canWrite, escapeHtml, knownScope, mcpBase, pkceMatches, publicBase, redirectHosts, redirectWith, resourceMetadata, scopeFor, sha256, validRedirectUri } from './oauth';
import { isCorsPath, isMcpPath, isOAuthApi } from './paths.js';

describe('mcp oauth', () => {
  it('checks PKCE S256 only', () => {
    const verifier = 'v'.repeat(43);
    expect(pkceMatches(verifier, sha256(verifier))).toBe(true);
    expect(pkceMatches(verifier, verifier)).toBe(false);
    expect(pkceMatches('short', sha256('short'))).toBe(false);
  });
  it("allows Claude's https callbacks and loopback http only", () => {
    expect(validRedirectUri('https://claude.ai/api/mcp/auth_callback')).toBe(true);
    expect(validRedirectUri('https://claude.com/api/mcp/auth_callback')).toBe(true);
    expect(validRedirectUri('https://evil.example/cb')).toBe(false);
    expect(validRedirectUri('https://claude.ai.evil.example/cb')).toBe(false);
    expect(validRedirectUri('https://mcp.example/cb', redirectHosts(' MCP.example ,'))).toBe(true);
    expect(validRedirectUri('http://127.0.0.1:33418/callback')).toBe(true);
    expect(validRedirectUri('http://evil.example/cb')).toBe(false);
    expect(validRedirectUri('https://claude.ai/cb#frag')).toBe(false);
    expect(validRedirectUri('javascript:alert(1)')).toBe(false);
  });
  it('knows the scopes: read, or read and write', () => {
    expect(knownScope(null)).toBe(true);
    expect(knownScope('mcp')).toBe(false);
    expect(knownScope('mcp:read mcp:write')).toBe(true);
    expect(knownScope('admin')).toBe(false);
    expect(canWrite(scopeFor(false))).toBe(false);
    expect(canWrite(scopeFor(true))).toBe(true);
  });
  it('takes PUBLIC_URL as the base, else the address of the request', () => {
    const url = new URL('http://192.168.1.5:4500/mcp');
    expect(publicBase(url, 'https://coach.example.org/')).toBe('https://coach.example.org');
    expect(publicBase(url, '')).toBe('http://192.168.1.5:4500');
    expect(publicBase(url, 'not a url')).toBe('http://192.168.1.5:4500');
  });
  it('publishes the discovery documents under one base', () => {
    const base = 'https://nas.tail1.ts.net:8443';
    expect(resourceMetadata(base)).toMatchObject({ resource: `${base}/mcp`, authorization_servers: [base] });
    expect(authServerMetadata(base)).toMatchObject({ issuer: base, token_endpoint: `${base}/oauth/token`, code_challenge_methods_supported: ['S256'] });
  });
  it('puts the MCP server on its public address and leaves the authorize page with the private app', () => {
    const url = new URL('https://nas.tail1.ts.net:8449/x');
    expect(mcpBase(url, 'https://nas.tail1.ts.net/')).toBe('https://nas.tail1.ts.net');
    expect(mcpBase(url, '')).toBe(publicBase(url));
    const m = authServerMetadata('https://nas.tail1.ts.net', 'https://nas.tail1.ts.net:8449');
    expect(m.authorization_endpoint).toBe('https://nas.tail1.ts.net:8449/oauth/authorize');
    expect(m.token_endpoint).toBe('https://nas.tail1.ts.net/oauth/token');
  });
  it('builds the way back and reads basic auth', () => {
    expect(redirectWith('https://x.example/cb?a=1', { code: 'c', state: 's', error: undefined })).toBe('https://x.example/cb?a=1&code=c&state=s');
    expect(basicAuth(`Basic ${Buffer.from('id:se:cret').toString('base64')}`)).toEqual(['id', 'se:cret']);
    expect(escapeHtml(`<a href="x">'`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;');
  });
  it('keeps the MCP and OAuth API paths away from sessions', () => {
    for (const p of ['/mcp', '/oauth/token', '/oauth/register', '/oauth/revoke', '/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-authorization-server'])
      expect(isMcpPath(p)).toBe(true);
    for (const p of ['/', '/signin', '/settings', '/mcpx', '/oauth/authorize', '/.well-known/other', '/_app/immutable/x.js']) expect(isMcpPath(p)).toBe(false);
    expect(isOAuthApi('/oauth/token')).toBe(true);
    expect(isOAuthApi('/oauth/authorize')).toBe(false);
    expect(isCorsPath('/mcp')).toBe(true);
  });
});
