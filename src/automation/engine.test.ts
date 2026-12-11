import { describe, expect, it } from 'vitest';
import { AutomationEngine } from './engine';
import { memoryStore } from '@/storage/kv';
import { SettingsRepository } from '@/storage/settings';
import type { AlarmScheduler, AutomationModule } from './types';

function setup() {
  const alarms = new Map<string, number>();
  const scheduler: AlarmScheduler = {
    schedule: async (n, p) => void alarms.set(n, p),
    clear: async (n) => void alarms.delete(n),
    clearAll: async (prefix) => [...alarms.keys()].filter((k) => k.startsWith(prefix)).forEach((k) => alarms.delete(k)),
  };
  const settings = new SettingsRepository(memoryStore(), async () => null);
  const engine = new AutomationEngine(memoryStore(), settings, scheduler, () => 1234);
  return { engine, settings, alarms };
}

const okModule = (id: AutomationModule['id']): AutomationModule => ({ id, run: async () => ({ summary: 'done' }) });

describe('AutomationEngine', () => {
  it('marks unregistered modules as unavailable and schedules nothing', async () => {
    const { engine, alarms } = setup();
    const s = await engine.start();
    expect(s.modules.pokemon.status).toBe('unavailable');
    expect(alarms.size).toBe(0);
  });

  it('schedules only enabled modules allowed by the global mode', async () => {
    const { engine, settings, alarms } = setup();
    engine.register(okModule('chests'));
    engine.register(okModule('drops'));
    await settings.update((s) => {
      s.globalMode = 'channelPointsOnly';
      s.modules.chests.enabled = true;
      s.modules.drops.enabled = true;
    });
    await engine.start();
    expect([...alarms.keys()]).toEqual(['module:chests']);
    await engine.stop();
    expect(alarms.size).toBe(0);
  });

  it('records results and errors per module', async () => {
    const { engine } = setup();
    engine.register(okModule('chests'));
    engine.register({ id: 'drops', run: async () => Promise.reject(new Error('boom')) });
    const a = await engine.runModule('chests');
    expect(a.modules.chests).toMatchObject({ status: 'idle', lastRunAt: 1234, lastResult: 'done' });
    const b = await engine.runModule('drops');
    expect(b.modules.drops.status).toBe('error');
    expect(b.modules.drops.errors[0]?.message).toBe('boom');
  });

  it('ignores alarms when automation is stopped', async () => {
    const { engine, settings } = setup();
    let runs = 0;
    engine.register({ id: 'chests', run: async () => ({ summary: String(++runs) }) });
    await settings.update((s) => {
      s.globalMode = 'full';
      s.modules.chests.enabled = true;
    });
    await engine.handleAlarm('module:chests');
    expect(runs).toBe(0);
    await engine.start();
    await engine.handleAlarm('module:chests');
    expect(runs).toBe(1);
  });
});
