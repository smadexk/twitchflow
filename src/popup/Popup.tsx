import { useEngineState } from '@/ui/useEngineState';
import { ModuleList } from '@/ui/ModuleList';

export function Popup() {
  const { state, error, send } = useEngineState();
  return (
    <div style={{ width: 340, padding: 14, display: 'grid', gap: 12 }}>
      <div className="row">
        <strong className="grow" style={{ fontSize: 15 }}>
          Twitch<span style={{ color: 'var(--accent-2)' }}>Flow</span>
        </strong>
        <span className="badge">
          <span className={`dot ${state?.engine.running ? 'ok' : ''}`} />
          {state?.engine.running ? 'Активна' : 'Остановлена'}
        </span>
      </div>
      {state && (
        <div className="muted">
          Аккаунт: {state.accounts.activeId ?? 'не подключён — войдите на twitch.tv'}
        </div>
      )}
      {error && <div className="error">{error}</div>}
      {state && (
        <>
          <button
            className={`btn ${state.engine.running ? '' : 'btn-primary'}`}
            onClick={() => send({ type: state.engine.running ? 'STOP_AUTOMATION' : 'START_AUTOMATION' })}
          >
            {state.engine.running ? 'Остановить автоматизацию' : 'Запустить автоматизацию'}
          </button>
          <ModuleList state={state} send={send} compact />
        </>
      )}
      <button className="btn" onClick={() => chrome.runtime.openOptionsPage()}>
        Открыть Dashboard
      </button>
    </div>
  );
}
