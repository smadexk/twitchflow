import { useState } from 'react';
import { useEngineState } from '@/ui/useEngineState';
import { ModuleList } from '@/ui/ModuleList';
import type { ModuleId } from '@/shared/types';
import { Accounts } from '@/ui/sections/Accounts';
import { ModeSelect, SettingsSection } from '@/ui/sections/Settings';
import { ModuleSection } from '@/ui/sections/ModuleSection';
import { ModuleExtras } from '@/ui/sections/ModuleExtras';
import { Statistics } from '@/ui/sections/Statistics';

const SECTIONS = [
  { key: 'overview', title: 'Overview' },
  { key: 'badges', title: 'Badges', module: 'badges' },
  { key: 'drops', title: 'Drops', module: 'drops' },
  { key: 'channelPoints', title: 'Channel Points', module: 'channelPoints' },
  { key: 'chests', title: 'Chests', module: 'chests' },
  { key: 'watchStreaks', title: 'Watch Streaks', module: 'watchStreaks' },
  { key: 'pokemon', title: 'Pokémon', module: 'pokemon' },
  { key: 'badgeRotation', title: 'Badge Rotation', module: 'badgeRotation' },
  { key: 'accounts', title: 'Accounts' },
  { key: 'statistics', title: 'Statistics' },
  { key: 'settings', title: 'Settings' },
] as const satisfies readonly { key: string; title: string; module?: ModuleId }[];

type SectionKey = (typeof SECTIONS)[number]['key'];

export function Dashboard() {
  const { state, error, send } = useEngineState();
  const [active, setActive] = useState<SectionKey>('overview');
  const section = SECTIONS.find((s) => s.key === active)!;
  const sessionLogin = state?.accounts.sessionLogin;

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
          <button className="badge" style={{ cursor: 'pointer' }} onClick={() => setActive('accounts')}>
            <span className={`dot ${sessionLogin ? 'ok' : 'warn'}`} />
            {state?.accounts.activeId ?? 'Аккаунт не подключён'}
          </button>
          <span className="grow" />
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
          <button className="btn" aria-label="Настройки" onClick={() => setActive('settings')}>
            ⚙
          </button>
        </header>
        <div style={{ padding: 24, display: 'grid', gap: 16, maxWidth: 960 }}>
          <div className="row">
            <h1 className="grow" style={{ margin: 0, fontSize: 22 }}>
              {section.title}
            </h1>
            {state && section.key === 'overview' && <ModeSelect state={state} send={send} />}
          </div>
          {error && <div className="card error">{error}</div>}
          {state && section.key === 'overview' && <ModuleList state={state} send={send} />}
          {state && 'module' in section && <ModuleSection id={section.module} state={state} send={send} />}
          {state && 'module' in section && <ModuleExtras id={section.module} state={state} send={send} />}
          {state && section.key === 'statistics' && <Statistics accountId={state.accounts.activeId} />}
          {state && section.key === 'accounts' && <Accounts state={state} send={send} />}
          {state && section.key === 'settings' && <SettingsSection state={state} send={send} />}
        </div>
      </main>
    </div>
  );
}
