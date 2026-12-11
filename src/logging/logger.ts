export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  at: number;
  level: LogLevel;
  scope: string;
  message: string;
  data?: unknown;
}

type Sink = (entry: LogEntry) => void;

const sinks = new Set<Sink>([
  (e) => {
    const fn = e.level === 'debug' ? console.debug : e.level === 'info' ? console.info : e.level === 'warn' ? console.warn : console.error;
    fn(`[TwitchFlow:${e.scope}] ${e.message}`, e.data ?? '');
  },
]);

export function addLogSink(sink: Sink): () => void {
  sinks.add(sink);
  return () => sinks.delete(sink);
}

const SECRET_KEYS = /token|authorization|secret|password/i;

/** Strips anything that looks like a credential before it reaches any sink. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SECRET_KEYS.test(k) ? '[redacted]' : redact(v, depth + 1)]),
  );
}

export function createLogger(scope: string) {
  const log = (level: LogLevel, message: string, data?: unknown) => {
    const entry: LogEntry = { at: Date.now(), level, scope, message };
    if (data !== undefined) entry.data = redact(data);
    sinks.forEach((s) => s(entry));
  };
  return {
    debug: (m: string, d?: unknown) => log('debug', m, d),
    info: (m: string, d?: unknown) => log('info', m, d),
    warn: (m: string, d?: unknown) => log('warn', m, d),
    error: (m: string, d?: unknown) => log('error', m, d),
  };
}

export type Logger = ReturnType<typeof createLogger>;

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
