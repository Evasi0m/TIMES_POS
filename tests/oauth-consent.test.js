import { describe, it, expect } from 'vitest';
import {
  isSafeRedirect,
  readAuthorizationId,
  summarizeAuthorization,
  urlWithoutAuthorization,
} from '../src/lib/oauth-consent.js';

describe('oauth consent helpers', () => {
  it('reads a well-formed authorization_id only', () => {
    expect(readAuthorizationId('?authorization_id=abc123DEF-_.~xyz')).toBe('abc123DEF-_.~xyz');
    expect(readAuthorizationId('?authorization_id=<script>')).toBeNull();
    expect(readAuthorizationId('?tiktok=connected')).toBeNull();
  });

  it('follows only https redirects, or http on localhost', () => {
    expect(isSafeRedirect('https://claude.ai/api/mcp/auth_callback?code=1')).toBe(true);
    expect(isSafeRedirect('http://localhost:33418/callback')).toBe(true);
    expect(isSafeRedirect('http://evil.example/cb')).toBe(false);
    expect(isSafeRedirect('javascript:alert(1)')).toBe(false);
  });

  it('summarizes details and detects an already-consented client', () => {
    expect(summarizeAuthorization({ redirect_url: 'https://claude.ai/cb?code=x' }))
      .toEqual({ alreadyConsented: true, redirectUrl: 'https://claude.ai/cb?code=x' });
    const s = summarizeAuthorization({
      authorization_id: 'a1', client: { name: 'Claude' }, redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      scope: 'openid email', user: { email: 'u@x' },
    });
    expect(s).toMatchObject({ alreadyConsented: false, clientName: 'Claude', redirectHost: 'claude.ai', scopes: ['openid', 'email'], userEmail: 'u@x' });
  });

  it('strips authorization_id from the URL and keeps other params', () => {
    expect(urlWithoutAuthorization('https://h/TIMES_POS/?authorization_id=abc&x=1#k')).toBe('/TIMES_POS/?x=1#k');
  });
});
