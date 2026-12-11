import { describe, expect, it } from 'vitest';
import { memoryStore } from './kv';
import { AppConfigRepository, SettingsRepository } from './settings';

describe('SettingsRepository', () => {
  it('keeps separate settings per account', async () => {
    let active: string | null = 'a';
    const repo = new SettingsRepository(memoryStore(), async () => active);
    await repo.patch({ globalMode: 'full', modules: { drops: { enabled: true } } });
    active = 'b';
    expect((await repo.load()).globalMode).toBe('manual');
    active = 'a';
    const a = await repo.load();
    expect(a.globalMode).toBe('full');
    expect(a.modules.drops.enabled).toBe(true);
    expect(a.modules.drops.intervalMinutes).toBe(5);
  });

  it('rejects invalid patches instead of resetting', async () => {
    const repo = new SettingsRepository(memoryStore(), async () => null);
    await repo.patch({ globalMode: 'full' });
    await expect(repo.patch({ modules: { drops: { intervalMinutes: 0 } } })).rejects.toThrow(/Некорректные/);
    expect((await repo.load()).globalMode).toBe('full');
  });
});

describe('AppConfigRepository', () => {
  it('validates the Client ID format', async () => {
    const repo = new AppConfigRepository(memoryStore());
    await expect(repo.patch({ twitchClientId: 'bad id' })).rejects.toThrow(/Client ID/);
    await repo.patch({ twitchClientId: 'x'.repeat(30) });
    expect((await repo.load()).twitchClientId).toBe('x'.repeat(30));
  });
});
