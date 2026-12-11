import { AutomationEngine, chromeAlarmScheduler } from '@/automation/engine';
import { chromeStore } from '@/storage/kv';
import { AppConfigRepository, SettingsRepository } from '@/storage/settings';
import { HistoryStore } from '@/storage/history';
import { AccountsRepository } from '@/accounts/repository';
import { AccountService } from '@/accounts/service';
import type { Request, Response, StateSnapshot } from '@/shared/messages';
import { createLogger, errorMessage } from '@/logging/logger';
import { chromeAccountPorts } from './ports';
import { chromeTabPort } from './tabs';
import { channelPointsModule, chestsModule, dropsModule } from '@/automation/modules/tabModules';
import { badgesModule } from '@/automation/modules/badges';
import { EventRecorder } from '@/automation/recorder';
import { contentPolicy } from '@/automation/policy';
import { chromeNotifyPort } from '@/notifications/notifier';
import { isContentRequest, type ContentRequest } from '@/shared/contentProtocol';
import { detectPageType } from '@/content/pageType';
import { badgeFeedKey, type BadgeFeedState } from '@/badges/feed';

const log = createLogger('background');
const local = chromeStore(chrome.storage.local);
const history = new HistoryStore();
const accountsRepo = new AccountsRepository(local);
const appConfig = new AppConfigRepository(chromeStore(chrome.storage.sync));
const settingsRepo = new SettingsRepository(chromeStore(chrome.storage.sync), () => accountsRepo.activeId());
const accounts = new AccountService(accountsRepo, appConfig, settingsRepo, chromeAccountPorts(history));
const engine = new AutomationEngine(local, settingsRepo, chromeAlarmScheduler());
const notify = chromeNotifyPort();
const addHistory = (e: Parameters<HistoryStore['add']>[0]) => history.add(e);
const activeId = () => accountsRepo.activeId();
const recorder = new EventRecorder({ store: local, addHistory, settings: () => settingsRepo.load(), activeId, notify });
const tabs = chromeTabPort();
engine.register(channelPointsModule(tabs));
engine.register(chestsModule(tabs));
engine.register(dropsModule(tabs));
engine.register(badgesModule({ store: local, activeId, addHistory, notify }));

const VALIDATE_ALARM = 'oauth:validate';

async function boot() {
  await accounts.syncSession();
  await engine.reconcile();
  await chrome.alarms.create(VALIDATE_ALARM, { periodInMinutes: 60, delayInMinutes: 1 });
  await accounts.validateAll().catch((err: unknown) => log.warn('token validation failed', { error: errorMessage(err) }));
}

// Listeners must be registered synchronously at top level so MV3 can wake the worker for them.
chrome.runtime.onInstalled.addListener(() => void boot());
chrome.runtime.onStartup.addListener(() => void boot());
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === VALIDATE_ALARM) {
    void accounts.validateAll().catch((err: unknown) => log.warn('token validation failed', { error: errorMessage(err) }));
    return;
  }
  void engine.handleAlarm(alarm.name);
});
chrome.cookies.onChanged.addListener(({ cookie }) => {
  if (cookie.name === 'login' && cookie.domain.endsWith('twitch.tv')) {
    void accounts.syncSession().then(() => engine.reconcile());
  }
});

async function handle(req: Request): Promise<void> {
  switch (req.type) {
    case 'GET_STATE':
      return;
    case 'START_AUTOMATION':
      await engine.start();
      return;
    case 'STOP_AUTOMATION':
      await engine.stop();
      return;
    case 'SET_MODULE_ENABLED':
      await settingsRepo.update((s) => {
        s.modules[req.id].enabled = req.enabled;
      });
      return;
    case 'SET_MODULE_PAUSED':
      await settingsRepo.update((s) => {
        s.modules[req.id].paused = req.paused;
      });
      return;
    case 'RUN_MODULE':
      await engine.runModule(req.id);
      return;
    case 'UPDATE_SETTINGS':
      await settingsRepo.patch(req.patch);
      return;
    case 'UPDATE_APP_CONFIG':
      await appConfig.patch(req.patch);
      return;
    case 'SYNC_SESSION':
      await accounts.syncSession();
      return;
    case 'CONNECT_OAUTH':
      await accounts.connectOAuth();
      return;
    case 'SET_ACTIVE_ACCOUNT':
      await accounts.setActive(req.id);
      return;
    case 'REMOVE_ACCOUNT':
      await accounts.remove(req.id);
      return;
  }
}

async function snapshot(): Promise<StateSnapshot> {
  const id = await activeId();
  return {
    points: id ? await recorder.points(id) : {},
    badgeFeed: (await local.get<BadgeFeedState>(badgeFeedKey(id ?? 'default'))) ?? null,
    engine: await engine.reconcile(),
    settings: await settingsRepo.load(),
    app: await appConfig.load(),
    accounts: await accounts.snapshot(),
    oauthRedirectUri: chrome.identity.getRedirectURL(),
  };
}

async function handleContent(req: ContentRequest, tabUrl: string | undefined): Promise<unknown> {
  if (req.type === 'TF_CONTENT_EVENT') {
    await recorder.handle(req.event);
    return null;
  }
  const path = tabUrl ? new URL(tabUrl).pathname : '/';
  const channel = detectPageType(path) === 'channel' ? path.split('/').filter(Boolean)[0]!.toLowerCase() : null;
  return contentPolicy(await settingsRepo.load(), (await engine.getState()).running, channel);
}

chrome.runtime.onMessage.addListener((req: Request | ContentRequest, sender, sendResponse: (r: unknown) => void) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (isContentRequest(req)) {
    handleContent(req, sender.tab?.url).then(sendResponse, (err: unknown) => {
      log.error('content request failed', { type: req.type, error: errorMessage(err) });
      sendResponse(null);
    });
    return true;
  }
  handle(req)
    .then(async () => sendResponse({ ok: true, state: await snapshot() }))
    .catch((err: unknown) => {
      log.error('request failed', { type: req.type, error: errorMessage(err) });
      sendResponse({ ok: false, error: errorMessage(err) });
    });
  return true;
});
