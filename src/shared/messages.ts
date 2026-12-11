import type { EngineState, ModuleId } from './types';
import type { Settings } from '@/storage/schema';

export type Request =
  | { type: 'GET_STATE' }
  | { type: 'START_AUTOMATION' }
  | { type: 'STOP_AUTOMATION' }
  | { type: 'SET_MODULE_ENABLED'; id: ModuleId; enabled: boolean }
  | { type: 'SET_MODULE_PAUSED'; id: ModuleId; paused: boolean }
  | { type: 'RUN_MODULE'; id: ModuleId };

export interface StateSnapshot {
  engine: EngineState;
  settings: Settings;
}

export type Response = { ok: true; state: StateSnapshot } | { ok: false; error: string };

export async function sendRequest(req: Request): Promise<StateSnapshot> {
  const res = (await chrome.runtime.sendMessage(req)) as Response | undefined;
  if (!res) throw new Error('Нет ответа от фонового процесса');
  if (!res.ok) throw new Error(res.error);
  return res.state;
}
