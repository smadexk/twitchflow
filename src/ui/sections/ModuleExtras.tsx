import { useEffect, useState } from 'react';
import type { Request, StateSnapshot } from '@/shared/messages';
import type { ModuleId } from '@/shared/types';
import { campaignStatus } from '@/badges/feed';
import { formatTime } from '../components';

const STATUS_RU = { active: 'Активна', upcoming: 'Скоро', ended: 'Завершена' } as const;

function Points({ state }: { state: StateSnapshot }) {
  const rows = Object.entries(state.points).sort((a, b) => b[1].at - a[1].at);
  return (
    <div className="card" style={{ display: 'grid', gap: 8 }}>
      <h2>Баланс по каналам</h2>
      {rows.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>Пока нет данных. Откройте канал на twitch.tv и запустите автоматизацию.</p>
      ) : (
        <table className="table">
          <thead><tr><th>Канал</th><th>Баллы</th><th>Обновлено</th></tr></thead>
          <tbody>
            {rows.map(([ch, b]) => (
              <tr key={ch}><td>{ch}</td><td>{b.exact === false ? '≈' : ''}{b.balance.toLocaleString('ru-RU')}</td><td className="muted">{formatTime(b.at)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function BadgeFeed({ state, send }: { state: StateSnapshot; send: (r: Request) => void }) {
  const saved = state.settings.feeds.badgeCampaignsUrl;
  const [url, setUrl] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setUrl(saved), [saved]);
  const feed = state.badgeFeed;

  async function save() {
    setError(null);
    const value = url.trim();
    if (value) {
      if (!/^https:\/\/\S+$/.test(value)) return setError('URL должен начинаться с https://');
      // Fetching a third-party host needs an explicit, user-granted host permission.
      const origin = `${new URL(value).origin}/*`;
      const granted = await chrome.permissions.request({ origins: [origin] }).catch(() => false);
      if (!granted) return setError(`Нет разрешения на доступ к ${origin}`);
    }
    send({ type: 'UPDATE_SETTINGS', patch: { feeds: { badgeCampaignsUrl: value } } });
  }

  return (
    <div className="card" style={{ display: 'grid', gap: 10 }}>
      <h2>JSON-фид кампаний значков</h2>
      <div className="row">
        <input className="input grow" value={url} placeholder="https://example.com/badges.json" onChange={(e) => setUrl(e.target.value)} />
        <button className="btn" disabled={url.trim() === saved} onClick={() => void save()}>Сохранить</button>
      </div>
      {error && <span className="error">{error}</span>}
      <span className="muted">Формат: {'{ "version": 1, "campaigns": [{ "id", "title", "requirements", "channels", "startsAt", "endsAt", "url" }] }'}</span>
      {feed && feed.url === saved && (
        <>
          <span className="muted">Загружено: {formatTime(feed.fetchedAt)} · кампаний: {feed.campaigns.length}</span>
          <table className="table">
            <thead><tr><th>Кампания</th><th>Как получить</th><th>Статус</th></tr></thead>
            <tbody>
              {feed.campaigns.map((c) => (
                <tr key={c.id}>
                  <td>{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.title}</a> : c.title}{c.channels.length > 0 && <div className="muted">{c.channels.join(', ')}</div>}</td>
                  <td>{c.requirements || '—'}</td>
                  <td>{STATUS_RU[campaignStatus(c, Date.now())]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

export function ModuleExtras({ id, state, send }: { id: ModuleId; state: StateSnapshot; send: (r: Request) => void }) {
  if (id === 'channelPoints' || id === 'chests') return <Points state={state} />;
  if (id === 'badges') return <BadgeFeed state={state} send={send} />;
  return null;
}
