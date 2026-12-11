import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '@/storage/kv';
import { parseSettings, type Settings } from '@/storage/schema';
import { chestsModule, dropsModule, NO_CHANNEL_TAB, TAB_NOT_RESPONDING, type TabPort } from './modules/tabModules';
import { badgesModule, NO_FEED_URL } from './modules/badges';
import { EventRecorder } from './recorder';
import { contentPolicy } from './policy';
import type { ScanReport } from '@/shared/contentProtocol';
import type { HistoryEvent } from '@/shared/types';

const settings = (patch: object = {}): Settings => parseSettings(patch);
const ctx = (s = settings()) => ({ settings: s, log: { debug() {}, info() {}, warn() {}, error() {} } as never, signal: new AbortController().signal });
const report = (p: Partial<ScanReport> = {}): ScanReport => ({
  page: 'channel', channel: 'a', balance: 10, playing: true, chestsClaimed: 0, dropsClaimed: [], dropsInProgress: [], ...p,
});

function tabs(list: { id: number; url: string }[], r: (id: number) => ScanReport | null): TabPort & { opened: string[]; closed: number[]; reloaded: number[] } {
  const opened: string[] = [];
  const closed: number[] = [];
  const reloaded: number[] = [];
  return {
    opened, closed, reloaded,
    reload: async (id) => void reloaded.push(id),
    listTwitchTabs: async () => list,
    scan: async (id) => r(id),
    open: async (url) => (opened.push(url), 99),
    close: async (id) => void closed.push(id),
  };
}

describe('content policy', () => {
  it('requires running engine, enabled module and favorite channel match', () => {
    const s = settings({ globalMode: 'full', modules: { chests: { enabled: true, favoriteChannels: ['fav'] }, channelPoints: { enabled: true } } });
    expect(contentPolicy(s, false, 'fav').chests).toBe(false);
    expect(contentPolicy(s, true, 'fav')).toMatchObject({ chests: true, channelPoints: true, drops: false });
    expect(contentPolicy(s, true, 'other').chests).toBe(false);
  });
});

describe('tab modules', () => {
  it('chests fails clearly without a channel tab', async () => {
    await expect(chestsModule(tabs([{ id: 1, url: 'https://www.twitch.tv/directory' }], () => null)).run(ctx())).rejects.toThrow(NO_CHANNEL_TAB);
  });

  it('chests reports tabs without a content script', async () => {
    await expect(chestsModule(tabs([{ id: 1, url: 'https://www.twitch.tv/a' }], () => null)).run(ctx())).rejects.toThrow(TAB_NOT_RESPONDING);
  });

  it('drops reloads a stale existing inventory tab once', async () => {
    let calls = 0;
    const t = tabs([{ id: 5, url: 'https://www.twitch.tv/drops/inventory' }], () => (++calls > 1 ? report({ page: 'dropsInventory' }) : null));
    await dropsModule(t, 0).run(ctx());
    expect(t.reloaded).toEqual([5]);
  });

  it('chests sums confirmed claims across channel tabs', async () => {
    const t = tabs([{ id: 1, url: 'https://www.twitch.tv/a' }, { id: 2, url: 'https://www.twitch.tv/b' }], (id) => report({ chestsClaimed: id }));
    expect((await chestsModule(t).run(ctx())).summary).toContain('сундуков собрано: 3');
  });

  it('drops opens inventory in background and closes it afterwards', async () => {
    const t = tabs([], () => report({ page: 'dropsInventory', dropsClaimed: ['Hat'], dropsInProgress: [{ label: 'Skin', percent: 40 }] }));
    const r = await dropsModule(t, 0).run(ctx());
    expect(t.opened).toEqual(['https://www.twitch.tv/drops/inventory']);
    expect(t.closed).toEqual([99]);
    expect(r.summary).toContain('Получено: 1 (Hat)');
    expect(r.summary).toContain('Skin 40%');
  });

  it('drops reuses an existing inventory tab and keeps it open', async () => {
    const t = tabs([{ id: 5, url: 'https://www.twitch.tv/drops/inventory' }], () => report({ page: 'dropsInventory' }));
    await dropsModule(t, 0).run(ctx());
    expect(t.opened).toEqual([]);
    expect(t.closed).toEqual([]);
  });

  it('drops errors when the page never answers', async () => {
    const t = tabs([], () => null);
    await expect(dropsModule(t, 0).run(ctx())).rejects.toThrow('не ответила');
    expect(t.closed).toEqual([99]);
  });
});

describe('event recorder', () => {
  function setup(s = settings()) {
    const history: Omit<HistoryEvent, 'id'>[] = [];
    const notify = { show: vi.fn(async () => {}) };
    const rec = new EventRecorder({
      store: memoryStore(), addHistory: async (e) => history.push(e), settings: async () => s, activeId: async () => 'u', notify, now: () => 1,
    });
    return { rec, history, notify };
  }

  it('records chest with amount and notifies only when confirmed', async () => {
    const { rec, history, notify } = setup();
    await rec.handle({ kind: 'chestClaimed', channel: 'a', amount: 50, balance: 150, confirmed: true });
    await rec.handle({ kind: 'chestClaimed', channel: 'a', amount: null, balance: 150, confirmed: false });
    expect(history.map((h) => [h.confirmed, h.amount])).toEqual([[true, 50], [false, undefined]]);
    expect(notify.show).toHaveBeenCalledTimes(1);
  });

  it('records accrued points only on growth after a known balance', async () => {
    const { rec, history } = setup();
    await rec.handle({ kind: 'balance', channel: 'a', balance: 100, exact: true });
    await rec.handle({ kind: 'balance', channel: 'a', balance: 90, exact: true });
    await rec.handle({ kind: 'balance', channel: 'a', balance: 125, exact: true });
    await rec.handle({ kind: 'balance', channel: 'a', balance: 45800, exact: false });
    await rec.handle({ kind: 'balance', channel: 'a', balance: 45900, exact: false });
    expect(history).toHaveLength(1);
    expect((await rec.points('u')).a).toMatchObject({ balance: 45900, exact: false });
    expect(history[0]).toMatchObject({ type: 'channelPoints.accrued', amount: 35, confirmed: true });
  });

  it('respects muted notifications', async () => {
    const { rec, notify } = setup(settings({ notifications: { muted: true } }));
    await rec.handle({ kind: 'dropClaimed', reward: 'Hat', confirmed: true });
    expect(notify.show).not.toHaveBeenCalled();
  });
});

describe('badges module', () => {
  const feed = {
    version: 1,
    campaigns: [
      { id: 'a', title: 'A', startsAt: '2020-01-01T00:00:00Z' },
      { id: 'b', title: 'B', endsAt: '2020-01-01T00:00:00Z' },
    ],
  };
  const deps = (body: unknown, ok = true) => {
    const history: Omit<HistoryEvent, 'id'>[] = [];
    const notify = { show: vi.fn(async () => {}) };
    const fetchImpl = vi.fn(async () => ({ ok, status: ok ? 200 : 404, json: async () => body }) as Response);
    return { history, notify, d: { store: memoryStore(), activeId: async () => 'u', addHistory: async (e: Omit<HistoryEvent, 'id'>) => void history.push(e), notify, fetchImpl, now: () => Date.parse('2026-12-11T00:00:00Z') } };
  };
  const withUrl = settings({ feeds: { badgeCampaignsUrl: 'https://x.test/f.json' } });

  it('requires a feed URL', async () => {
    await expect(badgesModule(deps(feed).d).run(ctx())).rejects.toThrow(NO_FEED_URL);
  });

  it('reports new active campaigns once', async () => {
    const { d, history, notify } = deps(feed);
    const m = badgesModule(d);
    expect((await m.run(ctx(withUrl))).summary).toBe('Кампаний в фиде: 2, активных: 1, новых: 1');
    expect((await m.run(ctx(withUrl))).summary).toContain('новых: 0');
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ type: 'badge.found', confirmed: false });
    expect(notify.show).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid feeds and HTTP errors', async () => {
    await expect(badgesModule(deps({ version: 2 }).d).run(ctx(withUrl))).rejects.toThrow('Некорректный JSON-фид');
    await expect(badgesModule(deps(feed, false).d).run(ctx(withUrl))).rejects.toThrow('HTTP 404');
  });
});
