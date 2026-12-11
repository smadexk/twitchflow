import { MODULE_IDS, type EngineState, type ModuleId, type ModuleRuntimeState } from '@/shared/types';
import { MODULE_DESCRIPTORS } from '@/shared/modules';
import { modulesAllowedByMode, type Settings } from '@/storage/schema';
import type { KeyValueStore } from '@/storage/kv';
import type { SettingsRepository } from '@/storage/settings';
import { createLogger, errorMessage } from '@/logging/logger';
import type { AlarmScheduler, AutomationModule } from './types';

const STATE_KEY = 'engine.v1';
export const ALARM_PREFIX = 'module:';
const MAX_ERRORS = 20;
const RUN_TIMEOUT_MS = 60_000;

const log = createLogger('engine');

function initialModuleState(id: ModuleId): ModuleRuntimeState {
  return { id, status: 'disabled', lastRunAt: null, lastResult: null, errors: [], unavailableReason: null };
}

export function initialEngineState(): EngineState {
  return {
    running: false,
    startedAt: null,
    modules: Object.fromEntries(MODULE_IDS.map((id) => [id, initialModuleState(id)])) as EngineState['modules'],
  };
}

/**
 * Orchestrates modules. All state lives in storage and every tick is driven by chrome.alarms,
 * so nothing depends on the MV3 service worker staying alive.
 */
export class AutomationEngine {
  private readonly modules = new Map<ModuleId, AutomationModule>();
  private readonly inFlight = new Set<ModuleId>();

  constructor(
    private readonly store: KeyValueStore,
    private readonly settingsRepo: SettingsRepository,
    private readonly alarms: AlarmScheduler,
    private readonly now: () => number = Date.now,
  ) {}

  register(module: AutomationModule) {
    this.modules.set(module.id, module);
  }

  async getState(): Promise<EngineState> {
    const stored = await this.store.get<EngineState>(STATE_KEY);
    const base = initialEngineState();
    if (!stored) return base;
    return { ...base, ...stored, modules: { ...base.modules, ...stored.modules } };
  }

  private async saveState(state: EngineState) {
    await this.store.set(STATE_KEY, state);
  }

  private async mutate(fn: (s: EngineState) => void): Promise<EngineState> {
    const s = await this.getState();
    fn(s);
    await this.saveState(s);
    return s;
  }

  private shouldSchedule(id: ModuleId, settings: Settings): boolean {
    const m = settings.modules[id];
    return m.enabled && !m.paused && modulesAllowedByMode(settings.globalMode).includes(id) && this.modules.has(id);
  }

  /** Recomputes statuses and alarms from settings. Safe to call on every SW start-up. */
  async reconcile(): Promise<EngineState> {
    const settings = await this.settingsRepo.load();
    const state = await this.getState();
    await this.alarms.clearAll(ALARM_PREFIX);
    for (const id of MODULE_IDS) {
      const ms = state.modules[id];
      const cfg = settings.modules[id];
      if (!this.modules.has(id)) {
        ms.status = 'unavailable';
        ms.unavailableReason = `${MODULE_DESCRIPTORS[id].note} Реализация: этап ${MODULE_DESCRIPTORS[id].stage}.`;
        continue;
      }
      ms.unavailableReason = null;
      if (!cfg.enabled) ms.status = 'disabled';
      else if (cfg.paused) ms.status = 'paused';
      else if (ms.status !== 'error') ms.status = 'idle';
      if (state.running && this.shouldSchedule(id, settings)) {
        await this.alarms.schedule(ALARM_PREFIX + id, cfg.intervalMinutes);
      }
    }
    await this.saveState(state);
    return state;
  }

  async start(): Promise<EngineState> {
    await this.mutate((s) => {
      s.running = true;
      s.startedAt = this.now();
    });
    log.info('automation started');
    return this.reconcile();
  }

  async stop(): Promise<EngineState> {
    await this.mutate((s) => {
      s.running = false;
      s.startedAt = null;
    });
    log.info('automation stopped');
    return this.reconcile();
  }

  async handleAlarm(name: string): Promise<void> {
    if (!name.startsWith(ALARM_PREFIX)) return;
    const id = name.slice(ALARM_PREFIX.length) as ModuleId;
    if (!MODULE_IDS.includes(id)) return;
    const state = await this.getState();
    const settings = await this.settingsRepo.load();
    if (!state.running || !this.shouldSchedule(id, settings)) return;
    await this.runModule(id);
  }

  /** Runs one module now (manual run or alarm tick). Never runs the same module concurrently. */
  async runModule(id: ModuleId): Promise<EngineState> {
    const module = this.modules.get(id);
    if (!module) return this.getState();
    if (this.inFlight.has(id)) return this.getState();
    this.inFlight.add(id);
    const settings = await this.settingsRepo.load();
    await this.mutate((s) => {
      s.modules[id].status = 'running';
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), RUN_TIMEOUT_MS);
    try {
      const res = await module.run({ settings, log: createLogger(id), signal: controller.signal });
      return await this.mutate((s) => {
        const ms = s.modules[id];
        ms.status = 'idle';
        ms.lastRunAt = this.now();
        ms.lastResult = res.summary;
      });
    } catch (err) {
      log.error(`module ${id} failed`, { error: errorMessage(err) });
      return await this.mutate((s) => {
        const ms = s.modules[id];
        ms.status = 'error';
        ms.lastRunAt = this.now();
        ms.errors = [{ at: this.now(), message: errorMessage(err) }, ...ms.errors].slice(0, MAX_ERRORS);
      });
    } finally {
      clearTimeout(timer);
      this.inFlight.delete(id);
    }
  }
}

export function chromeAlarmScheduler(): AlarmScheduler {
  return {
    async schedule(name, periodMinutes) {
      // Chrome 120+ allows a 30s minimum; we never go below 1 minute to stay gentle on Twitch.
      await chrome.alarms.create(name, { periodInMinutes: Math.max(1, periodMinutes), delayInMinutes: 0.5 });
    },
    async clear(name) {
      await chrome.alarms.clear(name);
    },
    async clearAll(prefix) {
      const all = await chrome.alarms.getAll();
      await Promise.all(all.filter((a) => a.name.startsWith(prefix)).map((a) => chrome.alarms.clear(a.name)));
    },
  };
}
