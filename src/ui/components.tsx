import type { ModuleStatus } from '@/shared/types';
import type { Feasibility } from '@/shared/modules';

export function Switch(props: { checked: boolean; disabled?: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-label={props.label}
      aria-checked={props.checked}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.checked)}
    />
  );
}

const STATUS: Record<ModuleStatus, { text: string; dot: string }> = {
  disabled: { text: 'Выключен', dot: '' },
  idle: { text: 'Ожидает', dot: 'ok' },
  running: { text: 'Работает', dot: 'accent' },
  paused: { text: 'Пауза', dot: 'warn' },
  error: { text: 'Ошибка', dot: 'err' },
  unavailable: { text: 'Не реализован', dot: '' },
};

export function StatusBadge({ status }: { status: ModuleStatus }) {
  const s = STATUS[status];
  return (
    <span className="badge">
      <span className={`dot ${s.dot}`} />
      {s.text}
    </span>
  );
}

const FEAS: Record<Feasibility, string> = {
  official: 'Официальный API',
  twitchTab: 'Нужна вкладка Twitch',
  partial: 'Частично',
  experimental: 'Экспериментально',
  blocked: 'Заблокировано',
};

export function FeasibilityBadge({ value }: { value: Feasibility }) {
  return <span className="badge">{FEAS[value]}</span>;
}

export function formatTime(ts: number | null): string {
  return ts ? new Date(ts).toLocaleString() : '—';
}
