import type { KeyValueStore } from '@/storage/kv';
import type { AccountRecord, AccountsState } from './types';

const STATE_KEY = 'accounts.v1';
const TOKENS_KEY = 'tokens.v1';
const SESSION_KEY = 'session.v1';

export const LOGIN_RE = /^[a-z0-9_]{1,25}$/;

export function normalizeLogin(login: string): string {
  const l = login.trim().toLowerCase();
  if (!LOGIN_RE.test(l)) throw new Error(`Некорректный логин Twitch: ${login}`);
  return l;
}

export class AccountLimitError extends Error {
  constructor(max: number) {
    super(`Достигнут лимит аккаунтов (${max}). Удалите аккаунт или увеличьте лимит в настройках.`);
    this.name = 'AccountLimitError';
  }
}

/** Account records in one key; OAuth tokens in a separate key that is never sent to UI. */
export class AccountsRepository {
  constructor(
    private readonly store: KeyValueStore,
    private readonly now: () => number = Date.now,
  ) {}

  async getState(): Promise<AccountsState> {
    return (await this.store.get<AccountsState>(STATE_KEY)) ?? { accounts: {}, activeId: null };
  }

  private async save(state: AccountsState) {
    await this.store.set(STATE_KEY, state);
  }

  async list(): Promise<AccountRecord[]> {
    return Object.values((await this.getState()).accounts).sort((a, b) => a.addedAt - b.addedAt);
  }

  async activeId(): Promise<string | null> {
    return (await this.getState()).activeId;
  }

  /** Creates or updates an account; enforces the configured account limit for new ones. */
  async upsert(login: string, maxAccounts: number, mutate: (a: AccountRecord) => void = () => {}): Promise<AccountRecord> {
    const id = normalizeLogin(login);
    const state = await this.getState();
    let acc = state.accounts[id];
    if (!acc) {
      if (Object.keys(state.accounts).length >= maxAccounts) throw new AccountLimitError(maxAccounts);
      acc = { id, login: id, seenInSession: false, oauth: null, addedAt: this.now(), lastSeenAt: this.now() };
    }
    acc.lastSeenAt = this.now();
    mutate(acc);
    state.accounts[id] = acc;
    state.activeId ??= id;
    await this.save(state);
    return acc;
  }

  async setActive(id: string): Promise<void> {
    const state = await this.getState();
    if (!state.accounts[id]) throw new Error(`Аккаунт ${id} не найден`);
    state.activeId = id;
    await this.save(state);
  }

  async remove(id: string): Promise<void> {
    const state = await this.getState();
    delete state.accounts[id];
    if (state.activeId === id) state.activeId = Object.keys(state.accounts)[0] ?? null;
    await this.save(state);
    await this.setToken(id, null);
  }

  /** Persisted so UI pages get a storage change event when the twitch.tv session changes. */
  async setSessionLogin(login: string | null): Promise<void> {
    if ((await this.store.get<string | null>(SESSION_KEY)) !== login) await this.store.set(SESSION_KEY, login);
  }

  async getToken(id: string): Promise<string | null> {
    return (await this.store.get<Record<string, string>>(TOKENS_KEY))?.[id] ?? null;
  }

  async setToken(id: string, token: string | null): Promise<void> {
    const tokens = (await this.store.get<Record<string, string>>(TOKENS_KEY)) ?? {};
    if (token) tokens[id] = token;
    else delete tokens[id];
    await this.store.set(TOKENS_KEY, tokens);
  }
}
