import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { HistoryEvent, HistoryEventType } from '@/shared/types';

interface TwitchFlowDB extends DBSchema {
  events: {
    key: number;
    value: HistoryEvent;
    indexes: { by_at: number; by_type: HistoryEventType; by_account: string };
  };
}

const DB_NAME = 'twitchflow';
const DB_VERSION = 1;

export class HistoryStore {
  private dbPromise: Promise<IDBPDatabase<TwitchFlowDB>> | null = null;

  private db() {
    this.dbPromise ??= openDB<TwitchFlowDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const events = db.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
        events.createIndex('by_at', 'at');
        events.createIndex('by_type', 'type');
        events.createIndex('by_account', 'accountId');
      },
    });
    return this.dbPromise;
  }

  async add(event: Omit<HistoryEvent, 'id'>): Promise<number> {
    return (await this.db()).add('events', event as HistoryEvent);
  }

  /** Events in [from, to), newest first. */
  async range(from: number, to: number, accountId?: string): Promise<HistoryEvent[]> {
    const db = await this.db();
    const all = await db.getAllFromIndex('events', 'by_at', IDBKeyRange.bound(from, to, false, true));
    return all.filter((e) => !accountId || e.accountId === accountId).reverse();
  }

  async countConfirmed(type: HistoryEventType, accountId?: string): Promise<number> {
    const db = await this.db();
    const all = await db.getAllFromIndex('events', 'by_type', type);
    return all.filter((e) => e.confirmed && (!accountId || e.accountId === accountId)).length;
  }

  async deleteAccount(accountId: string): Promise<number> {
    const db = await this.db();
    const tx = db.transaction('events', 'readwrite');
    let removed = 0;
    let cursor = await tx.store.index('by_account').openCursor(IDBKeyRange.only(accountId));
    while (cursor) {
      await cursor.delete();
      removed++;
      cursor = await cursor.continue();
    }
    await tx.done;
    return removed;
  }

  async pruneOlderThan(cutoff: number): Promise<number> {
    const db = await this.db();
    const tx = db.transaction('events', 'readwrite');
    let removed = 0;
    let cursor = await tx.store.index('by_at').openCursor(IDBKeyRange.upperBound(cutoff, true));
    while (cursor) {
      await cursor.delete();
      removed++;
      cursor = await cursor.continue();
    }
    await tx.done;
    return removed;
  }
}
