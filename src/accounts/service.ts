import { createLogger } from '@/logging/logger';
import type { AppConfigRepository, SettingsRepository } from '@/storage/settings';
import { buildAuthorizeUrl, parseAuthRedirect, randomState, revokeToken, validateToken, OAuthError } from '@/twitch/oauth';
import type { AccountsRepository } from './repository';
import { LOGIN_RE } from './repository';
import type { AccountsSnapshot } from './types';

const log = createLogger('accounts');

/** Browser capabilities the service needs; implemented with chrome.* in background, faked in tests. */
export interface AccountPorts {
  /** Value of the twitch.tv `login` cookie (null when signed out). Never reads auth cookies. */
  readSessionLogin(): Promise<string | null>;
  redirectUri(): string;
  launchAuthFlow(url: string, interactive: boolean): Promise<string>;
  fetchImpl: typeof fetch;
  deleteHistory(accountId: string): Promise<void>;
  now(): number;
}

export class AccountService {
  constructor(
    private readonly repo: AccountsRepository,
    private readonly appConfig: AppConfigRepository,
    private readonly settings: SettingsRepository,
    private readonly ports: AccountPorts,
  ) {}

  async snapshot(): Promise<AccountsSnapshot> {
    const state = await this.repo.getState();
    return {
      accounts: await this.repo.list(),
      activeId: state.activeId,
      sessionLogin: await this.sessionLogin(),
    };
  }

  private async sessionLogin(): Promise<string | null> {
    const raw = await this.ports.readSessionLogin();
    const l = raw?.trim().toLowerCase() ?? null;
    return l && LOGIN_RE.test(l) ? l : null;
  }

  /**
   * Registers the twitch.tv session account. Site-side automation always acts as this account,
   * so it also becomes the active one.
   */
  async syncSession(): Promise<string | null> {
    const login = await this.sessionLogin();
    await this.repo.setSessionLogin(login);
    if (!login) return null;
    const { maxAccounts } = await this.appConfig.load();
    try {
      await this.repo.upsert(login, maxAccounts, (a) => {
        a.seenInSession = true;
      });
      await this.settings.adoptDefaults(login);
      await this.repo.setActive(login);
    } catch (err) {
      log.warn('session account not registered', { error: (err as Error).message });
    }
    return login;
  }

  async connectOAuth(): Promise<string> {
    const { twitchClientId, maxAccounts } = await this.appConfig.load();
    if (!twitchClientId) throw new OAuthError('Не задан Twitch Client ID (Settings → Twitch OAuth)');
    const state = randomState();
    const url = buildAuthorizeUrl({ clientId: twitchClientId, redirectUri: this.ports.redirectUri(), state, forceVerify: true });
    const redirect = await this.ports.launchAuthFlow(url, true);
    const token = parseAuthRedirect(redirect, state);
    const info = await validateToken(token, this.ports.fetchImpl);
    if (!info) throw new OAuthError('Twitch вернул недействительный токен');
    if (info.clientId !== twitchClientId) throw new OAuthError('Токен выдан другому приложению');
    const now = this.ports.now();
    const acc = await this.repo.upsert(info.login, maxAccounts, (a) => {
      a.oauth = {
        userId: info.userId,
        scopes: info.scopes,
        expiresAt: info.expiresIn > 0 ? now + info.expiresIn * 1000 : null,
        validatedAt: now,
        valid: true,
      };
    });
    await this.repo.setToken(acc.id, token);
    await this.settings.adoptDefaults(acc.id);
    log.info('oauth account connected', { login: acc.id });
    return acc.id;
  }

  /** Hourly validation required by Twitch. Marks accounts invalid instead of deleting them. */
  async validateAll(): Promise<{ invalid: string[] }> {
    const invalid: string[] = [];
    const { maxAccounts } = await this.appConfig.load();
    for (const acc of await this.repo.list()) {
      const token = await this.repo.getToken(acc.id);
      if (!token || !acc.oauth) continue;
      const info = await validateToken(token, this.ports.fetchImpl);
      const now = this.ports.now();
      await this.repo.upsert(acc.id, maxAccounts, (a) => {
        if (!a.oauth) return;
        a.oauth.validatedAt = now;
        a.oauth.valid = info !== null;
        if (info) a.oauth.expiresAt = info.expiresIn > 0 ? now + info.expiresIn * 1000 : null;
      });
      if (!info) {
        invalid.push(acc.id);
        await this.repo.setToken(acc.id, null);
      }
    }
    return { invalid };
  }

  /** Revokes the token at Twitch, then deletes token, settings and local history of the account. */
  async remove(id: string): Promise<void> {
    const token = await this.repo.getToken(id);
    const { twitchClientId } = await this.appConfig.load();
    if (token && twitchClientId) await revokeToken(twitchClientId, token, this.ports.fetchImpl);
    await this.repo.remove(id);
    await this.settings.remove(id);
    await this.ports.deleteHistory(id);
    log.info('account removed', { login: id });
  }

  setActive(id: string) {
    return this.repo.setActive(id);
  }

  getActiveToken = async (): Promise<string | null> => {
    const id = await this.repo.activeId();
    return id ? this.repo.getToken(id) : null;
  };
}
