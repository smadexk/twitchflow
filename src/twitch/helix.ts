import { RateLimiter, realClock, type Clock } from './rateLimiter';

export const HELIX_BASE = 'https://api.twitch.tv/helix';

export class TwitchAuthError extends Error {
  constructor(message = 'Twitch отклонил токен (401)') {
    super(message);
    this.name = 'TwitchAuthError';
  }
}

export class TwitchApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'TwitchApiError';
  }
}

export interface HelixClientOptions {
  clientId: string;
  getToken: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  limiter?: RateLimiter;
  clock?: Clock;
  maxRetries?: number;
}

type Query = Record<string, string | number | readonly (string | number)[] | undefined>;

export class HelixClient {
  private readonly fetchImpl: typeof fetch;
  private readonly limiter: RateLimiter;
  private readonly clock: Clock;
  private readonly maxRetries: number;

  constructor(private readonly opts: HelixClientOptions) {
    this.fetchImpl = opts.fetchImpl ?? ((...a) => fetch(...a));
    this.clock = opts.clock ?? realClock;
    this.limiter = opts.limiter ?? new RateLimiter(800, 800 / 60_000, this.clock);
    this.maxRetries = opts.maxRetries ?? 3;
  }

  async get<T>(path: string, query: Query = {}): Promise<T> {
    const url = new URL(HELIX_BASE + path);
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined) continue;
      for (const item of Array.isArray(v) ? v : [v]) url.searchParams.append(k, String(item));
    }
    return this.request<T>(url.toString());
  }

  private async request<T>(url: string, attempt = 0): Promise<T> {
    const token = await this.opts.getToken();
    if (!token) throw new TwitchAuthError('Нет активного Twitch-аккаунта');
    await this.limiter.acquire();
    const res = await this.fetchImpl(url, {
      headers: { 'Client-Id': this.opts.clientId, Authorization: `Bearer ${token}` },
    });
    const num = (h: string) => {
      const v = res.headers.get(h);
      return v === null ? null : Number(v);
    };
    this.limiter.observe(num('Ratelimit-Remaining'), num('Ratelimit-Reset'));

    if (res.ok) return (await res.json()) as T;
    if (res.status === 401) throw new TwitchAuthError();
    const retriable = res.status === 429 || res.status >= 500;
    if (retriable && attempt < this.maxRetries) {
      if (res.status >= 500) await this.clock.sleep(1000 * 2 ** attempt);
      return this.request<T>(url, attempt + 1);
    }
    const body = await res.text().catch(() => '');
    throw new TwitchApiError(res.status, `Helix ${res.status}: ${body.slice(0, 200)}`);
  }
}
