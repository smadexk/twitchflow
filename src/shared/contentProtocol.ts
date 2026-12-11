import type { TwitchPageType } from '@/content/pageType';

/** Which tab-side automations the content script may perform right now. */
export interface ContentPolicy {
  channelPoints: boolean;
  chests: boolean;
  drops: boolean;
}

export const NO_POLICY: ContentPolicy = { channelPoints: false, chests: false, drops: false };

export interface DropProgress {
  label: string;
  percent: number;
}

export interface ScanReport {
  page: TwitchPageType;
  channel: string | null;
  /** Channel Points balance as shown by Twitch; null when the widget is absent (offline, logged out). */
  balance: number | null;
  /** Whether the stream video is actually playing (muted is fine). */
  playing: boolean | null;
  chestsClaimed: number;
  dropsClaimed: string[];
  dropsInProgress: DropProgress[];
}

export type ContentEvent =
  | { kind: 'chestClaimed'; channel: string; amount: number | null; balance: number | null; confirmed: boolean }
  | { kind: 'balance'; channel: string; balance: number; exact: boolean }
  | { kind: 'dropClaimed'; reward: string; confirmed: boolean };

/** Content script → background. */
export type ContentRequest = { type: 'TF_CONTENT_HELLO' } | { type: 'TF_CONTENT_EVENT'; event: ContentEvent };

/** Background → content script. */
export type TabRequest = { type: 'TF_SCAN'; policy: ContentPolicy; waitForRenderMs?: number };

export function isContentRequest(msg: unknown): msg is ContentRequest {
  const t = (msg as { type?: unknown } | null)?.type;
  return t === 'TF_CONTENT_HELLO' || t === 'TF_CONTENT_EVENT';
}
