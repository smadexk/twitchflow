import type { KeyValueStore } from './kv';
import { deepMerge, type DeepPartial } from '@/shared/deepMerge';
import {
  parseAppConfig,
  parseSettings,
  validateAppConfig,
  validateSettings,
  type AppConfig,
  type Settings,
} from './schema';

const DEFAULT_ACCOUNT = '_default';
export const settingsKey = (accountId: string | null) => `settings.v1:${accountId ?? DEFAULT_ACCOUNT}`;

/** Automation settings, stored separately for every account. */
export class SettingsRepository {
  constructor(
    private readonly store: KeyValueStore,
    private readonly activeAccountId: () => Promise<string | null>,
  ) {}

  async load(accountId?: string | null): Promise<Settings> {
    const id = accountId === undefined ? await this.activeAccountId() : accountId;
    return parseSettings(await this.store.get(settingsKey(id)));
  }

  async update(mutate: (s: Settings) => void, accountId?: string | null): Promise<Settings> {
    const id = accountId === undefined ? await this.activeAccountId() : accountId;
    const current = await this.load(id);
    mutate(current);
    const next = validateSettings(current);
    await this.store.set(settingsKey(id), next);
    return next;
  }

  patch(patch: DeepPartial<Settings>): Promise<Settings> {
    return this.update((s) => Object.assign(s, deepMerge(s, patch)));
  }

  /** Gives a newly added account the settings made before any account existed. */
  async adoptDefaults(accountId: string): Promise<void> {
    if ((await this.store.get(settingsKey(accountId))) !== undefined) return;
    const defaults = await this.store.get(settingsKey(null));
    if (defaults !== undefined) await this.store.set(settingsKey(accountId), parseSettings(defaults));
  }

  async remove(accountId: string): Promise<void> {
    await this.store.remove(settingsKey(accountId));
  }
}

const APP_KEY = 'app.v1';

export class AppConfigRepository {
  constructor(private readonly store: KeyValueStore) {}

  async load(): Promise<AppConfig> {
    return parseAppConfig(await this.store.get(APP_KEY));
  }

  async patch(patch: Partial<AppConfig>): Promise<AppConfig> {
    const next = validateAppConfig({ ...(await this.load()), ...patch });
    await this.store.set(APP_KEY, next);
    return next;
  }
}
