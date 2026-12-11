import { MODULE_IDS } from '@/shared/types';
import { MODULE_DESCRIPTORS } from '@/shared/modules';
import type { Request, StateSnapshot } from '@/shared/messages';
import { FeasibilityBadge, StatusBadge, Switch, formatTime } from './components';

export function ModuleList({ state, send, compact }: { state: StateSnapshot; send: (r: Request) => void; compact?: boolean }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {MODULE_IDS.map((id) => {
        const d = MODULE_DESCRIPTORS[id];
        const rt = state.engine.modules[id];
        const cfg = state.settings.modules[id];
        const unavailable = rt.status === 'unavailable';
        return (
          <div key={id} className="card" style={{ padding: compact ? 10 : 14 }}>
            <div className="row">
              <strong className="grow">{d.title}</strong>
              {!compact && <FeasibilityBadge value={d.feasibility} />}
              <StatusBadge status={rt.status} />
              <Switch
                label={`Включить ${d.title}`}
                checked={cfg.enabled}
                disabled={unavailable}
                onChange={(enabled) => send({ type: 'SET_MODULE_ENABLED', id, enabled })}
              />
            </div>
            {!compact && (
              <>
                <p className="muted" style={{ margin: '8px 0 0' }}>
                  {unavailable ? rt.unavailableReason : d.note}
                </p>
                {!unavailable && (
                  <div className="row" style={{ marginTop: 8 }}>
                    <span className="muted grow">Последний запуск: {formatTime(rt.lastRunAt)}</span>
                    <button className="btn" onClick={() => send({ type: 'SET_MODULE_PAUSED', id, paused: !cfg.paused })}>
                      {cfg.paused ? 'Продолжить' : 'Пауза'}
                    </button>
                    <button className="btn" onClick={() => send({ type: 'RUN_MODULE', id })}>
                      Запустить сейчас
                    </button>
                  </div>
                )}
                {rt.status === 'error' && rt.errors[0] && <p className="error">{rt.errors[0].message}</p>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
