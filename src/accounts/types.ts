export interface OAuthInfo {
  userId: string;
  scopes: string[];
  /** Epoch ms; null when Twitch reported no expiry. */
  expiresAt: number | null;
  validatedAt: number;
  valid: boolean;
}

export interface AccountRecord {
  /** Lower-case Twitch login; stable key for settings and history. */
  id: string;
  login: string;
  /** Account was seen as the logged-in twitch.tv session in this browser. */
  seenInSession: boolean;
  oauth: OAuthInfo | null;
  addedAt: number;
  lastSeenAt: number;
}

export interface AccountsState {
  accounts: Record<string, AccountRecord>;
  activeId: string | null;
}

/** What the UI receives: never contains tokens. */
export interface AccountsSnapshot {
  accounts: AccountRecord[];
  activeId: string | null;
  /** Login currently signed in on twitch.tv in this browser profile (null = signed out). */
  sessionLogin: string | null;
}
