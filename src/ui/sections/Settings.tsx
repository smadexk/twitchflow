import { useEffect, useState } from 'react';
import type { Request, StateSnapshot } from '@/shared/messages';
import { NOTIFICATION_CATEGORIES } from '@/storage/schema';
import type { GlobalMode } from '@/shared/types';
import { Switch } from '../components';

export const MODE_LABELS: Record<GlobalMode, string> = {
  full: 'Полная автоматизация',
  badgesOnly: 'Только сбор значков',
  dropsOnly: 'Только Twitch Drops',
  channelPointsOnly: 'Только Channel Points',
  manual: 'Ручной режим',
};

const CATEGORY_LABELS: Record<(typeof NOTIFICATION_CATEGORIES)[number], string> = {
  badges: 'Значки',
  drops: 'Drops',
  channelPoints: 'Channel Points',
  chests: 'Сундуки',
  streaks: 'Серии просмотра',
  auth: 'Авторизация',
  automation: 'Автоматизация',
};

export function ModeSelect({ state, send }: { state: StateSnapshot; send: (r: Request) => void }) {
  return (
    <select
      className="select"
      aria-label="Глобальный режим"
      value={state.settings.globalMode}
      onChange={(e) => send({ type: 'UPDATE_SETTINGS', patch: { globalMode: e.target.value as GlobalMode } })}
    >
      {Object.entries(MODE_LABELS).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}

export function SettingsSection({ state, send }: { state: StateSnapshot; send: (r: Request) => void }) {
  const n = state.settings.notifications;
  const [clientId, setClientId] = useState(state.app.twitchClientId);
  useEffect(() => setClientId(state.app.twitchClientId), [state.app.twitchClientId]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card" style={{ display: 'grid', gap: 12 }}>
        <h2>Автоматизация{state.accounts.activeId ? ` · ${state.accounts.activeId}` : ''}</h2>
        <div className="grid2">
          <label className="field">
            <span>Глобальный режим</span>
            <ModeSelect state={state} send={send} />
          </label>
          <label className="field">
            <span>Одновременно воспроизводимых эфиров</span>
            <select
              className="select"
              value={state.settings.limits.maxConcurrentWatch}
              onChange={(e) => send({ type: 'UPDATE_SETTINGS', patch: { limits: { maxConcurrentWatch: Number(e.target.value) } } })}
            >
              <option value={1}>1 (рекомендуется)</option>
              <option value={2}>2</option>
            </select>
          </label>
        </div>
        <p className="muted" style={{ margin: 0 }}>Настройки автоматизации и уведомлений хранятся отдельно для каждого аккаунта.</p>
      </div>

      <div className="card" style={{ display: 'grid', gap: 10 }}>
        <h2>Уведомления</h2>
        {(
          [
            ['enabled', 'Включить уведомления'],
            ['muted', 'Без звука'],
            ['importantOnly', 'Только важные'],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="row">
            <span className="grow">{label}</span>
            <Switch label={label} checked={n[key]} onChange={(v) => send({ type: 'UPDATE_SETTINGS', patch: { notifications: { [key]: v } } })} />
          </div>
        ))}
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {NOTIFICATION_CATEGORIES.map((c) => {
            const on = n.categories.includes(c);
            return (
              <button
                key={c}
                className="badge"
                style={{ cursor: 'pointer', borderColor: on ? 'var(--accent)' : undefined, opacity: n.enabled ? 1 : 0.5 }}
                aria-pressed={on}
                disabled={!n.enabled}
                onClick={() =>
                  send({
                    type: 'UPDATE_SETTINGS',
                    patch: { notifications: { categories: on ? n.categories.filter((x) => x !== c) : [...n.categories, c] } },
                  })
                }
              >
                {CATEGORY_LABELS[c]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="card" style={{ display: 'grid', gap: 12 }}>
        <h2>Twitch OAuth (необязательно)</h2>
        <p className="muted" style={{ margin: 0 }}>
          Без Client ID расширение работает через сессию twitch.tv. OAuth нужен для функций официального API (список отслеживаемых каналов, уведомления о
          начале эфира, новые глобальные значки). Client ID публичный — его может зарегистрировать любой аккаунт с 2FA на dev.twitch.tv/console.
        </p>
        <label className="field">
          <span>OAuth Redirect URL для регистрации приложения</span>
          <code>{state.oauthRedirectUri}</code>
        </label>
        <div className="row">
          <input className="input grow" placeholder="Client ID (30 символов)" value={clientId} onChange={(e) => setClientId(e.target.value.trim())} />
          <button className="btn btn-primary" disabled={clientId === state.app.twitchClientId} onClick={() => send({ type: 'UPDATE_APP_CONFIG', patch: { twitchClientId: clientId } })}>
            Сохранить
          </button>
        </div>
        <label className="field" style={{ maxWidth: 240 }}>
          <span>Лимит аккаунтов</span>
          <input
            className="input"
            type="number"
            min={1}
            max={50}
            value={state.app.maxAccounts}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v >= 1 && v <= 50) send({ type: 'UPDATE_APP_CONFIG', patch: { maxAccounts: v } });
            }}
          />
        </label>
      </div>
    </div>
  );
}
