import type { Request, StateSnapshot } from '@/shared/messages';
import { formatTime } from '../components';

export function Accounts({ state, send }: { state: StateSnapshot; send: (r: Request) => void }) {
  const { accounts, activeId, sessionLogin } = state.accounts;
  const oauthAvailable = state.app.twitchClientId !== '';
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card" style={{ display: 'grid', gap: 8 }}>
        <h2>Сессия twitch.tv</h2>
        {sessionLogin ? (
          <p style={{ margin: 0 }}>
            В браузере выполнен вход как <strong>{sessionLogin}</strong>. Автоматизация на сайте выполняется от этого аккаунта.
          </p>
        ) : (
          <p className="warn" style={{ margin: 0 }}>
            Вход на twitch.tv не выполнен. Войдите на сайт в этом профиле браузера — аккаунт появится автоматически.
          </p>
        )}
        {activeId && sessionLogin && activeId !== sessionLogin && (
          <p className="warn" style={{ margin: 0 }}>
            Активный аккаунт ({activeId}) отличается от сессии сайта. Модули, работающие во вкладке Twitch, используют {sessionLogin}.
          </p>
        )}
        <div className="row">
          <button className="btn" onClick={() => send({ type: 'SYNC_SESSION' })}>
            Обновить
          </button>
          <button className="btn" disabled={!oauthAvailable} onClick={() => send({ type: 'CONNECT_OAUTH' })}>
            Подключить через Twitch OAuth
          </button>
          {!oauthAvailable && <span className="muted">OAuth выключен: не задан Client ID (Settings).</span>}
        </div>
      </div>

      <div className="card" style={{ display: 'grid', gap: 8 }}>
        <h2>
          Аккаунты ({accounts.length}/{state.app.maxAccounts})
        </h2>
        {accounts.length === 0 && <p className="muted" style={{ margin: 0 }}>Пока нет аккаунтов.</p>}
        {accounts.map((a) => (
          <div key={a.id} className="row" style={{ padding: '8px 0', borderTop: '1px solid var(--border)' }}>
            <div className="grow" style={{ display: 'grid', gap: 2 }}>
              <strong>
                {a.login} {a.id === activeId && <span className="badge">активный</span>}
              </strong>
              <span className="muted">
                {a.seenInSession ? 'сессия сайта' : 'без сессии'} · OAuth:{' '}
                {a.oauth ? (a.oauth.valid ? `подключён (проверен ${formatTime(a.oauth.validatedAt)})` : 'токен недействителен — переподключите') : 'нет'}
              </span>
            </div>
            {a.id !== activeId && (
              <button className="btn" onClick={() => send({ type: 'SET_ACTIVE_ACCOUNT', id: a.id })}>
                Сделать активным
              </button>
            )}
            <button
              className="btn btn-danger"
              onClick={() => {
                if (confirm(`Удалить ${a.login}? Токен будет отозван, настройки и история аккаунта удалены.`)) send({ type: 'REMOVE_ACCOUNT', id: a.id });
              }}
            >
              Удалить
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
