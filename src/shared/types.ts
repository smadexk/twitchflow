export const MODULE_IDS = [
  'channelPoints',
  'chests',
  'drops',
  'badges',
  'watchStreaks',
  'badgeRotation',
  'pokemon',
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

export type ModuleStatus = 'disabled' | 'idle' | 'running' | 'paused' | 'error' | 'unavailable';

export type GlobalMode = 'full' | 'badgesOnly' | 'dropsOnly' | 'channelPointsOnly' | 'manual';

export interface ModuleErrorEntry {
  at: number;
  message: string;
}

export interface ModuleRuntimeState {
  id: ModuleId;
  status: ModuleStatus;
  lastRunAt: number | null;
  lastResult: string | null;
  /** Ring buffer, newest first. */
  errors: ModuleErrorEntry[];
  /** Reason shown in UI when status is 'unavailable'. */
  unavailableReason: string | null;
}

export interface EngineState {
  running: boolean;
  startedAt: number | null;
  modules: Record<ModuleId, ModuleRuntimeState>;
}

export type HistoryEventType =
  | 'badge.found'
  | 'badge.earned'
  | 'drop.campaignStarted'
  | 'drop.claimed'
  | 'channelPoints.accrued'
  | 'chest.claimed'
  | 'streak.expiring'
  | 'streak.extended'
  | 'pokemon.evolved'
  | 'auth.error'
  | 'campaign.ended'
  | 'automation.stopped';

export interface HistoryEvent {
  id?: number;
  accountId: string;
  type: HistoryEventType;
  moduleId: ModuleId | null;
  at: number;
  /** True only when Twitch confirmed the result (server response or confirmed UI state). */
  confirmed: boolean;
  channel?: string;
  amount?: number;
  details?: Record<string, unknown>;
}
