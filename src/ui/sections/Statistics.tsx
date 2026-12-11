import { useEffect, useMemo, useState } from 'react';
import { HistoryStore } from '@/storage/history';
import type { HistoryEvent, HistoryEventType } from '@/shared/types';
import { formatTime } from '../components';

const LABELS: Partial<Record<HistoryEventType, string>> = {
  'chest.claimed': 'Сундук',
  'channelPoints.accrued': 'Баллы',
  'drop.claimed': 'Drop',
  'badge.found': 'Кампания значка',
  'automation.stopped': 'Остановка',
  'auth.error': 'Ошибка входа',
};
const PERIODS = [
  { label: '24 часа', ms: 86_400_000 },
  { label: '7 дней', ms: 7 * 86_400_000 },
  { label: '30 дней', ms: 30 * 86_400_000 },
];

export interface Totals {
  points: number;
  chests: number;
  drops: number;
  unconfirmed: number;
}

export function totals(events: HistoryEvent[]): Totals {
  const t: Totals = { points: 0, chests: 0, drops: 0, unconfirmed: 0 };
  for (const e of events) {
    if (!e.confirmed) {
      if (e.type === 'chest.claimed' || e.type === 'drop.claimed') t.unconfirmed++;
      continue;
    }
    if (e.type === 'chest.claimed') t.chests++;
    if (e.type === 'drop.claimed') t.drops++;
    if ((e.type === 'chest.claimed' || e.type === 'channelPoints.accrued') && e.amount) t.points += e.amount;
  }
  return t;
}

function describe(e: HistoryEvent): string {
  const reward = typeof e.details?.reward === 'string' ? e.details.reward : typeof e.details?.title === 'string' ? e.details.title : '';
  return [e.channel, e.amount !== undefined ? `+${e.amount}` : '', reward].filter(Boolean).join(' · ');
}

export function Statistics({ accountId }: { accountId: string | null }) {
  const store = useMemo(() => new HistoryStore(), []);
  const [period, setPeriod] = useState(PERIODS[0]!.ms);
  const [events, setEvents] = useState<HistoryEvent[]>([]);

  useEffect(() => {
    if (!accountId) return setEvents([]);
    let alive = true;
    const load = () => void store.range(Date.now() - period, Date.now() + 1, accountId).then((e) => alive && setEvents(e));
    load();
    const t = setInterval(load, 5_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [store, period, accountId]);

  if (!accountId) return <div className="card muted">Аккаунт не подключён.</div>;
  const t = totals(events);
  return (
    <>
      <div className="row">
        {PERIODS.map((p) => (
          <button key={p.ms} className={`btn ${p.ms === period ? 'btn-primary' : ''}`} onClick={() => setPeriod(p.ms)}>{p.label}</button>
        ))}
      </div>
      <div className="grid2" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {([
          ['Баллов получено', t.points],
          ['Сундуков', t.chests],
          ['Drops', t.drops],
          ['Не подтверждено', t.unconfirmed],
        ] as const).map(([k, v]) => (
          <div key={k} className="card"><div className="muted">{k}</div><div style={{ fontSize: 24, fontWeight: 600 }}>{v.toLocaleString('ru-RU')}</div></div>
        ))}
      </div>
      <div className="card" style={{ display: 'grid', gap: 8 }}>
        <h2>История</h2>
        {events.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Событий за период нет.</p>
        ) : (
          <table className="table">
            <thead><tr><th>Время</th><th>Событие</th><th>Детали</th><th>Статус</th></tr></thead>
            <tbody>
              {events.slice(0, 200).map((e) => (
                <tr key={e.id}>
                  <td className="muted">{formatTime(e.at)}</td>
                  <td>{LABELS[e.type] ?? e.type}</td>
                  <td>{describe(e)}</td>
                  <td>{e.confirmed ? 'Подтверждено' : <span className="error">Не подтверждено</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
