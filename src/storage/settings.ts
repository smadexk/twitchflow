import type { KeyValueStore } from './kv';
import { parseSettings, type Settings } from './schema';

const KEY = 'settings.v1';

export class SettingsRepository {
  constructor(private readonly store: KeyValueStore) {}

  async load(): Promise<Settings> {
    return parseSettings(await this.store.get(KEY));
  }

  async update(mutate: (s: Settings) => void): Promise<Settings> {
    const current = await this.load();
    mutate(current);
    const next = parseSettings(current);
    await this.store.set(KEY, next);
    return next;
  }
}
