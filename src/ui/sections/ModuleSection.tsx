import { useEffect, useState } from 'react';
import type { Request, StateSnapshot } from '@/shared/messages';
import type { ModuleId } from '@/shared/types';
import { MODULE_DESCRIPTORS } from '@/shared/modules';
import { FeasibilityBadge, StatusBadge, Switch, formatTime } from '../components';

const LOGIN_RE = /^[a-zA-Z0-9_]{1,25}$/;

export function ModuleSection({ id, state, send }: { id: ModuleId; state: StateSnapshot; send: (r: Request) => void }) {
  const d = MODULE_DESCRIPTORS[id];
  const rt = state.engine.modules[id];
  const cfg = state.settings.modules[id];
  const unavailable = rt.status === 'unavailable';
  const [channels, setChannels] = useState(cfg.favoriteChannels.join(', '));
  useEffect(() => setChannels(cfg.favoriteChannels.join(', ')), [cfg.favoriteChannels]);
  const parsed = channels.split(/[\s,]+/).filter(Boolean);
  const invalid = parsed.filter((c) => !LOGIN_RE.test(c));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card" style={{ display: 'grid', gap: 10 }}>
        <div className="row">
          <FeasibilityBadge value={d.feasibility} />
          <StatusBadge status={rt.status} />
          {d.requiresTwitchTab && <span className="badge">Требуется открытая вкладка twitch.tv</span>}
          <span className="grow" />
          <Switch label={`Включить ${d.title}`} checked={cfg.enabled} disabled={unavailable} onChange={(enabled) => send({ type: 'SET_MODULE_ENABLED', id, enabled })} />
        </div>
        <p style={{ margin: 0 }}>{d.note}</p>
        {unavailable ? (
          <p className="muted" style={{ margin: 0 }}>Реализация: этап {d.stage}.</p>
        ) : (
          <div className="row">
            <span className="muted grow">
              Последний запуск: {formatTime(rt.lastRunAt)}
              {rt.lastResult ? ` · ${rt.lastResult}` : ''}
            </span>
            <button className="btn" onClick={() => send({ type: 'SET_MODULE_PAUSED', id, paused: !cfg.paused })}>
              {cfg.paused ? 'Продолжить' : 'Пауза'}
            </button>
            <button className="btn" onClick={() => send({ type: 'RUN_MODULE', id })}>
              Запустить сейчас
            </button>
          </div>
        )}
      </div>

      <div className="card" style={{ display: 'grid', gap: 12 }}>
        <h2>Настройки модуля</h2>
        <div className="grid2">
          <label className="field">
            <span>Интервал проверки, мин</span>
            <input
              className="input"
              type="number"
              min={1}
              max={1440}
              value={cfg.intervalMinutes}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (v >= 1 && v <= 1440) send({ type: 'UPDATE_SETTINGS', patch: { modules: { [id]: { intervalMinutes: v } } } });
              }}
            />
          </label>
          <label className="field">
            <span>Избранные каналы (через запятую)</span>
            <div className="row">
              <input className="input grow" value={channels} onChange={(e) => setChannels(e.target.value)} placeholder="streamer1, streamer2" />
              <button
                className="btn"
                disabled={invalid.length > 0 || parsed.join(',') === cfg.favoriteChannels.join(',')}
                onClick={() => send({ type: 'UPDATE_SETTINGS', patch: { modules: { [id]: { favoriteChannels: parsed.map((c) => c.toLowerCase()) } } } })}
              >
                Сохранить
              </button>
            </div>
            {invalid.length > 0 && <span className="error">Некорректные логины: {invalid.join(', ')}</span>}
          </label>
        </div>
      </div>

      <div className="card" style={{ display: 'grid', gap: 6 }}>
        <h2>Журнал ошибок</h2>
        {rt.errors.length === 0 ? (
          <span className="muted">Ошибок нет.</span>
        ) : (
          rt.errors.map((e) => (
            <div key={e.at} className="row">
              <span className="muted">{formatTime(e.at)}</span>
              <span className="error">{e.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
