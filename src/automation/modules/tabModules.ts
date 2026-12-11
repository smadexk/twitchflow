import type { ContentPolicy, ScanReport } from '@/shared/contentProtocol';
import { NO_POLICY } from '@/shared/contentProtocol';
import { detectPageType } from '@/content/pageType';
import type { AutomationModule, ModuleRunContext } from '../types';
import { channelAllowed } from '../policy';
import type { ModuleId } from '@/shared/types';

export interface TwitchTab {
  id: number;
  url: string;
}

/** Port over chrome.tabs so modules are testable. */
export interface TabPort {
  listTwitchTabs(): Promise<TwitchTab[]>;
  scan(tabId: number, policy: ContentPolicy, waitForRenderMs?: number): Promise<ScanReport | null>;
  open(url: string): Promise<number>;
  reload(tabId: number): Promise<void>;
  close(tabId: number): Promise<void>;
}

export const TAB_NOT_RESPONDING =
  'Вкладки канала не отвечают: обновите страницу twitch.tv (после установки или обновления расширения это нужно один раз).';

export const NO_CHANNEL_TAB =
  'Нет открытой вкладки канала twitch.tv. Баллы и сундуки начисляются только при просмотре эфира: откройте канал (можно без звука).';

const channelOf = (url: string) => {
  const u = new URL(url);
  return detectPageType(u.pathname) === 'channel' ? u.pathname.split('/').filter(Boolean)[0]!.toLowerCase() : null;
};

/** A run (scheduled or "Run now") acts for its own module only, on channels allowed by favorites. */
async function scanChannels(tabs: TabPort, ctx: ModuleRunContext, id: 'chests' | 'channelPoints') {
  const all = (await tabs.listTwitchTabs()).filter((t) => channelOf(t.url));
  if (all.length === 0) throw new Error(NO_CHANNEL_TAB);
  const reports: ScanReport[] = [];
  for (const t of all) {
    if (ctx.signal.aborted) break;
    const policy: ContentPolicy = { ...NO_POLICY, [id]: channelAllowed(id as ModuleId, ctx.settings, channelOf(t.url)) };
    const r = await tabs.scan(t.id, policy, 10_000);
    if (r) reports.push(r);
  }
  if (reports.length === 0) throw new Error(TAB_NOT_RESPONDING);
  return reports;
}

export function chestsModule(tabs: TabPort): AutomationModule {
  return {
    id: 'chests',
    async run(ctx) {
      const reports = await scanChannels(tabs, ctx, 'chests');
      const claimed = reports.reduce((n, r) => n + r.chestsClaimed, 0);
      const noWidget = reports.filter((r) => r.balance === null).length;
      return {
        summary: `Вкладок: ${reports.length}, сундуков собрано: ${claimed}` + (noWidget ? `, без виджета баллов: ${noWidget}` : ''),
      };
    },
  };
}

export function channelPointsModule(tabs: TabPort): AutomationModule {
  return {
    id: 'channelPoints',
    async run(ctx) {
      const reports = await scanChannels(tabs, ctx, 'channelPoints');
      const parts = reports.filter((r) => r.channel).map((r) => `${r.channel}: ${r.balance ?? '—'}${r.playing === false ? ' (плеер на паузе)' : ''}`);
      return { summary: parts.length ? parts.join(' · ') : 'Виджет баллов не найден' };
    },
  };
}

export const INVENTORY_URL = 'https://www.twitch.tv/drops/inventory';

export function dropsModule(tabs: TabPort, retryDelayMs = 2_000): AutomationModule {
  return {
    id: 'drops',
    async run(ctx) {
      const existing = (await tabs.listTwitchTabs()).find((t) => detectPageType(new URL(t.url).pathname) === 'dropsInventory');
      const tabId = existing?.id ?? (await tabs.open(INVENTORY_URL));
      const policy: ContentPolicy = { ...NO_POLICY, drops: true };
      try {
        let report: ScanReport | null = null;
        for (let i = 0; i < 10 && !report && !ctx.signal.aborted; i++) {
          report = await tabs.scan(tabId, policy, 15_000);
          // A tab opened before the extension was (re)loaded has no content script until reloaded.
          if (!report && i === 0 && existing) await tabs.reload(tabId);
          if (!report) await new Promise((r) => setTimeout(r, retryDelayMs));
        }
        if (!report) throw new Error('Страница инвентаря Drops не ответила (вы вошли на twitch.tv?)');
        const progress = report.dropsInProgress.map((d) => `${d.label} ${d.percent}%`).slice(0, 3);
        return {
          summary:
            `Получено: ${report.dropsClaimed.length}` +
            (report.dropsClaimed.length ? ` (${report.dropsClaimed.join(', ')})` : '') +
            `; в процессе: ${report.dropsInProgress.length}` +
            (progress.length ? ` — ${progress.join(', ')}` : ''),
        };
      } finally {
        if (!existing) await tabs.close(tabId).catch(() => undefined);
      }
    },
  };
}
