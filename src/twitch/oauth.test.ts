import { describe, expect, it, vi } from 'vitest';
import { buildAuthorizeUrl, parseAuthRedirect, revokeToken, validateToken, OAuthError } from './oauth';

describe('oauth', () => {
  it('builds the implicit-grant authorize URL', () => {
    const url = new URL(buildAuthorizeUrl({ clientId: 'cid', redirectUri: 'https://abc.chromiumapp.org/', state: 's1', forceVerify: true }));
    expect(url.origin + url.pathname).toBe('https://id.twitch.tv/oauth2/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'token',
      client_id: 'cid',
      redirect_uri: 'https://abc.chromiumapp.org/',
      scope: 'user:read:follows',
      state: 's1',
      force_verify: 'true',
    });
  });

  it('parses the token from the fragment and checks state', () => {
    const ok = 'https://abc.chromiumapp.org/#access_token=tok123&scope=user%3Aread%3Afollows&state=s1&token_type=bearer';
    expect(parseAuthRedirect(ok, 's1')).toBe('tok123');
    expect(() => parseAuthRedirect(ok, 'other')).toThrow(OAuthError);
    expect(() => parseAuthRedirect('https://abc.chromiumapp.org/?error=access_denied&error_description=The+user+denied&state=s1', 's1')).toThrow(
      /The user denied/,
    );
  });

  it('validates tokens and returns null on 401', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ client_id: 'c', login: 'bob', user_id: '1', scopes: ['user:read:follows'], expires_in: 3600 })))
      .mockResolvedValueOnce(new Response('', { status: 401 }));
    await expect(validateToken('t', fetchImpl)).resolves.toEqual({ clientId: 'c', login: 'bob', userId: '1', scopes: ['user:read:follows'], expiresIn: 3600 });
    expect(fetchImpl.mock.calls[0]![1]).toEqual({ headers: { Authorization: 'OAuth t' } });
    await expect(validateToken('t', fetchImpl)).resolves.toBeNull();
  });

  it('revokes via form POST and tolerates already-invalid tokens', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('', { status: 400 }));
    await revokeToken('cid', 'tok', fetchImpl);
    expect(fetchImpl.mock.calls[0]![1].body).toBe('client_id=cid&token=tok');
  });
});
