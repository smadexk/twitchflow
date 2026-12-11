import type { AutomationModule } from '../types';
import type { KeyValueStore } from '@/storage/kv';
import type { HistoryEvent } from '@/shared/types';
import { badgeFeedKey, campaignStatus, parseBadgeFeed, type BadgeFeedState } from '@/badges/feed';
import { shouldNotify, type NotifyPort } from '@/notifications/notifier';

export interface BadgesDeps {
  store: KeyValueStore;
  activeId(): Promise<string | null>;
  addHistory(e: Omit<HistoryEvent, 'id'>): Promise<unknown>;
  notify: NotifyPort;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export const NO_FEED_URL = 'Не задан URL JSON-фида кампаний значков (раздел Badges).';

/**
 * Tracks badge campaigns from the user's own JSON feed. Twitch has no API for a viewer's earned
 * badges or campaign requirements, so the module reports new/active campaigns but never claims a badge.
 */
export function badgesModule(d: BadgesDeps): AutomationModule {
  return {
    id: 'badges',
    async run(ctx) {
      const url = ctx.settings.feeds.badgeCampaignsUrl;
      if (!url) throw new Error(NO_FEED_URL);
      const accountId = (await d.activeId()) ?? 'default';
      const res = await (d.fetchImpl ?? fetch)(url, { signal: ctx.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(`Фид недоступен: HTTP ${res.status}`);
      const campaigns = parseBadgeFeed(await res.json());
      const now = (d.now ?? Date.now)();
      const prev = await d.store.get<BadgeFeedState>(badgeFeedKey(accountId));
      const seen = new Set(prev?.url === url ? prev.seenIds : []);
      const fresh = campaigns.filter((c) => !seen.has(c.id) && campaignStatus(c, now) !== 'ended');
      for (const c of fresh) {
        await d.addHistory({ accountId, type: 'badge.found', moduleId: 'badges', at: now, confirmed: false, details: { id: c.id, title: c.title } });
      }
      if (fresh.length && shouldNotify(ctx.settings, 'badges', true)) {
        await d.notify.show(fresh.length === 1 ? 'Новая кампания значка' : `Новых кампаний значков: ${fresh.length}`, fresh.map((c) => c.title).join(', ').slice(0, 200));
      }
      await d.store.set<BadgeFeedState>(badgeFeedKey(accountId), {
        url, fetchedAt: now, campaigns, seenIds: [...new Set([...seen, ...campaigns.map((c) => c.id)])],
      });
      const active = campaigns.filter((c) => campaignStatus(c, now) === 'active').length;
      return { summary: `Кампаний в фиде: ${campaigns.length}, активных: ${active}, новых: ${fresh.length}` };
    },
  };
}
