import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { HistoryStore } from './history';

describe('HistoryStore', () => {
  it('stores events, counts only confirmed ones and prunes old', async () => {
    const h = new HistoryStore();
    await h.add({ accountId: 'a', type: 'chest.claimed', moduleId: 'chests', at: 100, confirmed: true });
    await h.add({ accountId: 'a', type: 'chest.claimed', moduleId: 'chests', at: 200, confirmed: false });
    await h.add({ accountId: 'b', type: 'drop.claimed', moduleId: 'drops', at: 300, confirmed: true });
    expect(await h.countConfirmed('chest.claimed')).toBe(1);
    expect((await h.range(0, 1000, 'a')).map((e) => e.at)).toEqual([200, 100]);
    expect(await h.pruneOlderThan(150)).toBe(1);
    expect((await h.range(0, 1000)).length).toBe(2);
  });
});
