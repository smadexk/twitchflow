import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '@/storage/kv';
import { AppConfigRepository, SettingsRepository } from '@/storage/settings';
import { AccountsRepository } from './repository';
import { AccountService, type AccountPorts } from './service';

const CID = 'a'.repeat(30);

function setup(opts: { session?: string | null; maxAccounts?: number } = {}) {
  const store = memoryStore();
  const repo = new AccountsRepository(store, () => 1000);
  const app = new AppConfigRepository(store);
  const settings = new SettingsRepository(store, () => repo.activeId());
  let session = opts.session ?? null;
  const ports: AccountPorts = {
    readSessionLogin: async () => session,
    redirectUri: () => 'https://ext.chromiumapp.org/',
    launchAuthFlow: vi.fn(async (url: string) => {
      const state = new URL(url).searchParams.get('state');
      return `https://ext.chromiumapp.org/#access_token=tok&state=${state}`;
    }),
    fetchImpl: vi.fn(async (url: string | URL | Request) =>
      String(url).endsWith('/validate')
        ? new Response(JSON.stringify({ client_id: CID, login: 'OAuthUser', user_id: '42', scopes: ['user:read:follows'], expires_in: 100 }))
        : new Response(''),
    ) as unknown as typeof fetch,
    deleteHistory: vi.fn(async () => {}),
    now: () => 5000,
  };
  const svc = new AccountService(repo, app, settings, ports);
  return { svc, repo, app, settings, ports, setSession: (s: string | null) => (session = s) };
}

describe('AccountService', () => {
  it('registers the twitch.tv session account and makes it active', async () => {
    const { svc, setSession } = setup({ session: 'Alice' });
    await svc.syncSession();
    setSession('bob');
    await svc.syncSession();
    const snap = await svc.snapshot();
    expect(snap.accounts.map((a) => a.id)).toEqual(['alice', 'bob']);
    expect(snap.activeId).toBe('bob');
    expect(snap.sessionLogin).toBe('bob');
  });

  it('carries settings made before sign-in over to the first account', async () => {
    const { svc, settings } = setup({ session: 'alice' });
    await settings.patch({ globalMode: 'dropsOnly' });
    await svc.syncSession();
    expect((await settings.load()).globalMode).toBe('dropsOnly');
  });

  it('ignores invalid session cookie values', async () => {
    const { svc } = setup({ session: '<script>' });
    expect(await svc.syncSession()).toBeNull();
    expect((await svc.snapshot()).accounts).toEqual([]);
  });

  it('respects the account limit from app config', async () => {
    const { svc, app, setSession } = setup({ session: 'a1' });
    await app.patch({ maxAccounts: 1 });
    await svc.syncSession();
    setSession('a2');
    await svc.syncSession();
    expect((await svc.snapshot()).accounts.map((a) => a.id)).toEqual(['a1']);
  });

  it('refuses OAuth without a Client ID', async () => {
    const { svc } = setup();
    await expect(svc.connectOAuth()).rejects.toThrow(/Client ID/);
  });

  it('connects OAuth, keeps the token out of snapshots and removes everything on delete', async () => {
    const { svc, repo, app, settings, ports } = setup();
    await app.patch({ twitchClientId: CID });
    expect(await svc.connectOAuth()).toBe('oauthuser');
    const snap = await svc.snapshot();
    expect(JSON.stringify(snap)).not.toContain('tok');
    expect(snap.accounts[0]?.oauth).toMatchObject({ userId: '42', valid: true, expiresAt: 5000 + 100_000 });
    expect(await svc.getActiveToken()).toBe('tok');

    await settings.update((s) => {
      s.globalMode = 'full';
    }, 'oauthuser');
    await svc.remove('oauthuser');
    expect(await repo.getToken('oauthuser')).toBeNull();
    expect((await settings.load('oauthuser')).globalMode).toBe('manual');
    expect(ports.deleteHistory).toHaveBeenCalledWith('oauthuser');
    expect((ports.fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls.some(([u]) => String(u).endsWith('/revoke'))).toBe(true);
  });

  it('marks accounts invalid when hourly validation fails', async () => {
    const { svc, app, repo, ports } = setup();
    await app.patch({ twitchClientId: CID });
    await svc.connectOAuth();
    (ports.fetchImpl as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(new Response('', { status: 401 }));
    expect(await svc.validateAll()).toEqual({ invalid: ['oauthuser'] });
    expect((await repo.list())[0]?.oauth?.valid).toBe(false);
    expect(await repo.getToken('oauthuser')).toBeNull();
  });
});
