import { describe, expect, it } from 'vitest';
import { modulesAllowedByMode, parseSettings } from './schema';

describe('settings schema', () => {
  it('fills defaults for empty storage', () => {
    const s = parseSettings(undefined);
    expect(s.globalMode).toBe('manual');
    expect(s.modules.drops.enabled).toBe(false);
    expect(s.limits.maxConcurrentWatch).toBe(1);
  });

  it('falls back to defaults on invalid data', () => {
    expect(parseSettings({ globalMode: 'hack' }).globalMode).toBe('manual');
  });

  it('rejects invalid channel logins', () => {
    const s = parseSettings({ modules: { drops: { favoriteChannels: ['ok_name', 'bad name!'] } } });
    expect(s.modules.drops.favoriteChannels).toEqual([]);
  });

  it('maps global modes to modules', () => {
    expect(modulesAllowedByMode('manual')).toEqual([]);
    expect(modulesAllowedByMode('channelPointsOnly')).toEqual(['channelPoints', 'chests']);
  });
});
