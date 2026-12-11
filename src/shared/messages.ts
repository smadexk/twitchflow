import type { EngineState, ModuleId } from './types';
import type { AppConfig, Settings } from '@/storage/schema';
import type { AccountsSnapshot } from '@/accounts/types';
import type { DeepPartial } from './deepMerge';
import type { PointsState } from '@/automation/recorder';
import type { BadgeFeedState } from '@/badges/feed';

export type Request =
  | { type: 'GET_STATE' }
  | { type: 'START_AUTOMATION' }
  | { type: 'STOP_AUTOMATION' }
  | { type: 'SET_MODULE_ENABLED'; id: ModuleId; enabled: boolean }
  | { type: 'SET_MODULE_PAUSED'; id: ModuleId; paused: boolean }
  | { type: 'RUN_MODULE'; id: ModuleId }
  | { type: 'UPDATE_SETTINGS'; patch: DeepPartial<Settings> }
  | { type: 'UPDATE_APP_CONFIG'; patch: Partial<AppConfig> }
  | { type: 'SYNC_SESSION' }
  | { type: 'CONNECT_OAUTH' }
  | { type: 'SET_ACTIVE_ACCOUNT'; id: string }
  | { type: 'REMOVE_ACCOUNT'; id: string };

export interface StateSnapshot {
  engine: EngineState;
  settings: Settings;
  app: AppConfig;
  accounts: AccountsSnapshot;
  /** Redirect URL to register in the Twitch developer console. */
  oauthRedirectUri: string;
  /** Last Channel Points balances seen per channel for the active account. */
  points: PointsState;
  badgeFeed: BadgeFeedState | null;
}

export type Response = { ok: true; state: StateSnapshot } | { ok: false; error: string };

export async function sendRequest(req: Request): Promise<StateSnapshot> {
  const res = (await chrome.runtime.sendMessage(req)) as Response | undefined;
  if (!res) throw new Error('Нет ответа от фонового процесса');
  if (!res.ok) throw new Error(res.error);
  return res.state;
}
