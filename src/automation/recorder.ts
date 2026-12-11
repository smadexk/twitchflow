import type { ContentEvent } from '@/shared/contentProtocol';
import type { HistoryEvent } from '@/shared/types';
import type { KeyValueStore } from '@/storage/kv';
import type { Settings } from '@/storage/schema';
import { shouldNotify, type NotifyPort } from '@/notifications/notifier';

export interface ChannelBalance {
  balance: number;
  /** False for display-rounded values like "45.8K". */
  exact?: boolean;
  at: number;
}
export type PointsState = Record<string, ChannelBalance>;
export const pointsKey = (accountId: string) => `points.v1:${accountId}`;

export interface RecorderDeps {
  store: KeyValueStore;
  addHistory(e: Omit<HistoryEvent, 'id'>): Promise<unknown>;
  settings(): Promise<Settings>;
  activeId(): Promise<string | null>;
  notify: NotifyPort;
  now?: () => number;
}

/** Turns tab reports into history, balances and notifications. Only confirmed results count as success. */
export class EventRecorder {
  constructor(private readonly d: RecorderDeps) {}

  async handle(ev: ContentEvent): Promise<void> {
    const accountId = await this.d.activeId();
    if (!accountId) return;
    const at = (this.d.now ?? Date.now)();
    const settings = await this.d.settings();
    switch (ev.kind) {
      case 'chestClaimed': {
        await this.d.addHistory({
          accountId, type: 'chest.claimed', moduleId: 'chests', at, confirmed: ev.confirmed, channel: ev.channel,
          ...(ev.amount !== null && { amount: ev.amount }),
        });
        if (ev.confirmed && shouldNotify(settings, 'chests', false)) {
          await this.d.notify.show('Сундук получен', `${ev.channel}: ${ev.amount !== null ? `+${ev.amount}` : 'бонус'} баллов`);
        }
        return;
      }
      case 'balance': {
        const prev = (await this.points(accountId))[ev.channel];
        await this.setBalance(accountId, ev.channel, ev.balance, ev.exact, at);
        // Rounded values ("45.8K") cannot give a truthful delta.
        if (prev?.exact && ev.exact && ev.balance > prev.balance) {
          await this.d.addHistory({
            accountId, type: 'channelPoints.accrued', moduleId: 'channelPoints', at, confirmed: true,
            channel: ev.channel, amount: ev.balance - prev.balance,
          });
        }
        return;
      }
      case 'dropClaimed': {
        await this.d.addHistory({
          accountId, type: 'drop.claimed', moduleId: 'drops', at, confirmed: ev.confirmed, details: { reward: ev.reward },
        });
        if (shouldNotify(settings, 'drops', true)) {
          await this.d.notify.show(ev.confirmed ? 'Drop получен' : 'Drop: получение не подтверждено', ev.reward);
        }
        return;
      }
    }
  }

  async points(accountId: string): Promise<PointsState> {
    return (await this.d.store.get<PointsState>(pointsKey(accountId))) ?? {};
  }

  private async setBalance(accountId: string, channel: string, balance: number, exact: boolean, at: number) {
    const all = await this.points(accountId);
    all[channel] = { balance, exact, at };
    await this.d.store.set(pointsKey(accountId), all);
  }
}
