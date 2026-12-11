import { AutomationEngine, chromeAlarmScheduler } from '@/automation/engine';
import { chromeStore } from '@/storage/kv';
import { SettingsRepository } from '@/storage/settings';
import type { Request, Response } from '@/shared/messages';
import { createLogger, errorMessage } from '@/logging/logger';

const log = createLogger('background');
const settingsRepo = new SettingsRepository(chromeStore(chrome.storage.sync));
const engine = new AutomationEngine(chromeStore(chrome.storage.local), settingsRepo, chromeAlarmScheduler());

// Listeners must be registered synchronously at top level so MV3 can wake the worker for them.
chrome.runtime.onInstalled.addListener(() => void engine.reconcile());
chrome.runtime.onStartup.addListener(() => void engine.reconcile());
chrome.alarms.onAlarm.addListener((alarm) => void engine.handleAlarm(alarm.name));

async function handle(req: Request) {
  switch (req.type) {
    case 'GET_STATE':
      return engine.reconcile();
    case 'START_AUTOMATION':
      return engine.start();
    case 'STOP_AUTOMATION':
      return engine.stop();
    case 'SET_MODULE_ENABLED':
      await settingsRepo.update((s) => {
        s.modules[req.id].enabled = req.enabled;
      });
      return engine.reconcile();
    case 'SET_MODULE_PAUSED':
      await settingsRepo.update((s) => {
        s.modules[req.id].paused = req.paused;
      });
      return engine.reconcile();
    case 'RUN_MODULE':
      return engine.runModule(req.id);
  }
}

chrome.runtime.onMessage.addListener((req: Request, sender, sendResponse: (r: Response) => void) => {
  if (sender.id !== chrome.runtime.id) return false;
  handle(req)
    .then(async (engineState) => sendResponse({ ok: true, state: { engine: engineState, settings: await settingsRepo.load() } }))
    .catch((err: unknown) => {
      log.error('request failed', { type: req.type, error: errorMessage(err) });
      sendResponse({ ok: false, error: errorMessage(err) });
    });
  return true;
});
