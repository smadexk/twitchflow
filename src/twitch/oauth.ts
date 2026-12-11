/**
 * Twitch OAuth (Implicit Grant) for a public browser-extension client.
 * Docs: https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/#implicit-grant-flow
 */
export const OAUTH_BASE = 'https://id.twitch.tv/oauth2';
export const DEFAULT_SCOPES = ['user:read:follows'] as const;

export interface ValidatedToken {
  clientId: string;
  login: string;
  userId: string;
  scopes: string[];
  /** Seconds until expiry as reported by Twitch (0 = no expiry). */
  expiresIn: number;
}

export class OAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OAuthError';
  }
}

export function buildAuthorizeUrl(p: { clientId: string; redirectUri: string; state: string; scopes?: readonly string[]; forceVerify?: boolean }): string {
  const url = new URL(`${OAUTH_BASE}/authorize`);
  url.searchParams.set('response_type', 'token');
  url.searchParams.set('client_id', p.clientId);
  url.searchParams.set('redirect_uri', p.redirectUri);
  url.searchParams.set('scope', (p.scopes ?? DEFAULT_SCOPES).join(' '));
  url.searchParams.set('state', p.state);
  if (p.forceVerify) url.searchParams.set('force_verify', 'true');
  return url.toString();
}

/** Extracts the access token from the redirect URL fragment, verifying the CSRF state. */
export function parseAuthRedirect(redirectUrl: string, expectedState: string): string {
  const url = new URL(redirectUrl);
  const params = new URLSearchParams(url.hash.startsWith('#') ? url.hash.slice(1) : url.search.slice(1));
  const query = url.searchParams;
  const error = params.get('error') ?? query.get('error');
  if (error) throw new OAuthError(`Twitch отказал в авторизации: ${query.get('error_description') ?? params.get('error_description') ?? error}`);
  if ((params.get('state') ?? query.get('state')) !== expectedState) throw new OAuthError('Несовпадение state — возможна CSRF-атака');
  const token = params.get('access_token');
  if (!token) throw new OAuthError('Twitch не вернул access_token');
  return token;
}

/** Twitch requires validating tokens on start-up and hourly. Returns null when the token is invalid. */
export async function validateToken(token: string, fetchImpl: typeof fetch = fetch): Promise<ValidatedToken | null> {
  const res = await fetchImpl(`${OAUTH_BASE}/validate`, { headers: { Authorization: `OAuth ${token}` } });
  if (res.status === 401) return null;
  if (!res.ok) throw new OAuthError(`Ошибка проверки токена: ${res.status}`);
  const b = (await res.json()) as { client_id: string; login: string; user_id: string; scopes: string[] | null; expires_in: number };
  return { clientId: b.client_id, login: b.login, userId: b.user_id, scopes: b.scopes ?? [], expiresIn: b.expires_in };
}

export async function revokeToken(clientId: string, token: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  const res = await fetchImpl(`${OAUTH_BASE}/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, token }).toString(),
  });
  // 400 "Invalid token" means it is already revoked or expired — the goal is reached either way.
  if (!res.ok && res.status !== 400) throw new OAuthError(`Не удалось отозвать токен: ${res.status}`);
}

export function randomState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
