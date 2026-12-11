import { useState } from 'react';
import { useEngineState } from '@/ui/useEngineState';
import { ModuleList } from '@/ui/ModuleList';
import { MODULE_DESCRIPTORS } from '@/shared/modules';
import type { ModuleId } from '@/shared/types';
import { FeasibilityBadge, StatusBadge } from '@/ui/components';

const SECTIONS = [
  { key: 'overview', title: 'Overview' },
  { key: 'badges', title: 'Badges', module: 'badges' },
  { key: 'drops', title: 'Drops', module: 'drops' },
  { key: 'channelPoints', title: 'Channel Points', module: 'channelPoints' },
  { key: 'chests', title: 'Chests', module: 'chests' },
  { key: 'watchStreaks', title: 'Watch Streaks', module: 'watchStreaks' },
  { key: 'pokemon', title: 'Pokémon', module: 'pokemon' },
  { key: 'badgeRotation', title: 'Badge Rotation', module: 'badgeRotation' },
  { key: 'accounts', title: 'Accounts', stage: 5 },
  { key: 'statistics', title: 'Statistics', stage: 5 },
  { key: 'settings', title: 'Settings', stage: 2 },
] as const satisfies readonly { key: string; title: string; module?: ModuleId; stage?: number }[];

type SectionKey = (typeof SECTIONS)[number]['key'];

export function Dashboard() {
  const { state, error, send } = useEngineState();
  const [active, setActive] = useState<SectionKey>('overview');
  const section = SECTIONS.find((s) => s.key === active)!;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', minHeight: '100vh' }}>
      <nav style={{ background: 'var(--card)', borderRight: '1px solid var(--border)', padding: 16, display: 'grid', alignContent: 'start', gap: 4 }}>
        <strong style={{ fontSize: 17, margin: '4px 8px 16px' }}>
          Twitch<span style={{ color: 'var(--accent-2)' }}>Flow</span>
        </strong>
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() => setActive(s.key)}
            style={{
              textAlign: 'left', padding: '8px 10px', borderRadius: 8, border: 0,
              background: s.key === active ? 'rgba(145,71,255,.18)' : 'transparent',
              color: s.key === active ? 'var(--accent-2)' : 'var(--text)',
            }}
          >
            {s.title}
          </button>
        ))}
      </nav>
      <main style={{ display: 'grid', alignContent: 'start' }}>
        <header className="row" style={{ padding: '12px 24px', borderBottom: '1px solid var(--border)' }}>
          <span className="muted grow">Аккаунт: не подключён (OAuth — этап 2)</span>
          <span className="badge">
            <span className={`dot ${state?.engine.running ? 'ok' : ''}`} />
            {state?.engine.running ? 'Автоматизация активна' : 'Автоматизация остановлена'}
          </span>
          {state && (
            <button
              className={`btn ${state.engine.running ? '' : 'btn-primary'}`}
              onClick={() => send({ type: state.engine.running ? 'STOP_AUTOMATION' : 'START_AUTOMATION' })}
            >
              {state.engine.running ? 'Остановить автоматизацию' : 'Запустить автоматизацию'}
            </button>
          )}
        </header>
        <div style={{ padding: 24, display: 'grid', gap: 16, maxWidth: 960 }}>
          <h1 style={{ margin: 0, fontSize: 22 }}>{section.title}</h1>
          {error && <div className="error">{error}</div>}
          {state && section.key === 'overview' && <ModuleList state={state} send={send} />}
          {state && 'module' in section && (
            <div className="card" style={{ display: 'grid', gap: 10 }}>
              <div className="row">
                <FeasibilityBadge value={MODULE_DESCRIPTORS[section.module].feasibility} />
                <StatusBadge status={state.engine.modules[section.module].status} />
                {MODULE_DESCRIPTORS[section.module].requiresTwitchTab && <span className="badge">Требуется открытая вкладка twitch.tv</span>}
              </div>
              <p style={{ margin: 0 }}>{MODULE_DESCRIPTORS[section.module].note}</p>
              <p className="muted" style={{ margin: 0 }}>Реализация: этап {MODULE_DESCRIPTORS[section.module].stage}.</p>
            </div>
          )}
          {'stage' in section && <div className="card muted">Раздел появится на этапе {section.stage}.</div>}
        </div>
      </main>
    </div>
  );
}
