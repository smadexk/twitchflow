import { describe, expect, it, vi } from 'vitest';
import { HelixClient, TwitchAuthError } from './helix';
import { fakeClock } from '@/test/fakeClock';

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

describe('HelixClient', () => {
  it('sends Client-Id and bearer token and builds repeated query params', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => json({ data: [] }));
    const client = new HelixClient({ clientId: 'cid', getToken: async () => 'tok', fetchImpl: fetchImpl as typeof fetch, clock: fakeClock() });
    await client.get('/streams', { user_login: ['a', 'b'], first: 20 });
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toBe('https://api.twitch.tv/helix/streams?user_login=a&user_login=b&first=20');
    expect(init?.headers).toEqual({ 'Client-Id': 'cid', Authorization: 'Bearer tok' });
  });

  it('retries 429 after the reset time', async () => {
    const clock = fakeClock(0);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 429, { 'Ratelimit-Remaining': '0', 'Ratelimit-Reset': '5' }))
      .mockResolvedValueOnce(json({ data: [1] }));
    const client = new HelixClient({ clientId: 'c', getToken: async () => 't', fetchImpl, clock });
    await expect(client.get('/x')).resolves.toEqual({ data: [1] });
    expect(clock.t).toBeGreaterThanOrEqual(5000);
  });

  it('throws TwitchAuthError on 401 without retrying', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json({}, 401));
    const client = new HelixClient({ clientId: 'c', getToken: async () => 't', fetchImpl, clock: fakeClock() });
    await expect(client.get('/x')).rejects.toBeInstanceOf(TwitchAuthError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
