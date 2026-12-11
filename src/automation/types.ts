import type { ModuleId } from '@/shared/types';
import type { Settings } from '@/storage/schema';
import type { Logger } from '@/logging/logger';

export interface ModuleRunContext {
  settings: Settings;
  log: Logger;
  signal: AbortSignal;
}

export interface ModuleRunResult {
  summary: string;
}

/** Contract every automation module implements. Modules are added in stages 3–4. */
export interface AutomationModule {
  readonly id: ModuleId;
  run(ctx: ModuleRunContext): Promise<ModuleRunResult>;
}

/** Port over chrome.alarms so the engine can be tested and survives service-worker restarts. */
export interface AlarmScheduler {
  schedule(name: string, periodMinutes: number): Promise<void>;
  clear(name: string): Promise<void>;
  clearAll(prefix: string): Promise<void>;
}
