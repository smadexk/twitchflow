export type TwitchPageType = 'channel' | 'dropsInventory' | 'dropsCampaigns' | 'directory' | 'other';

const RESERVED = new Set([
  'directory', 'drops', 'settings', 'subscriptions', 'inventory', 'wallet', 'videos', 'search', 'downloads',
  'jobs', 'p', 'turbo', 'friends', 'messages', 'payments', 'prime', 'u', 'moderator', 'popout',
]);

export function detectPageType(pathname: string): TwitchPageType {
  const parts = pathname.split('/').filter(Boolean);
  const first = parts[0]?.toLowerCase();
  if (!first) return 'other';
  if (first === 'drops' && parts[1] === 'inventory') return 'dropsInventory';
  if (first === 'drops' && parts[1] === 'campaigns') return 'dropsCampaigns';
  if (first === 'directory') return 'directory';
  if (!RESERVED.has(first) && /^[a-z0-9_]{1,25}$/.test(first) && parts.length === 1) return 'channel';
  return 'other';
}
