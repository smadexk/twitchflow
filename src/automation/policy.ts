import type { ContentPolicy } from '@/shared/contentProtocol';
import { modulesAllowedByMode, type Settings } from '@/storage/schema';
import type { ModuleId } from '@/shared/types';

export function moduleActive(id: ModuleId, settings: Settings, running: boolean): boolean {
  const m = settings.modules[id];
  return running && m.enabled && !m.paused && modulesAllowedByMode(settings.globalMode).includes(id);
}

/** Tab-side permissions. Favorite channels restrict chests/points to those channels when set. */
export function channelAllowed(id: ModuleId, settings: Settings, channel: string | null): boolean {
  const fav = settings.modules[id].favoriteChannels;
  return fav.length === 0 || (channel !== null && fav.includes(channel));
}

export function contentPolicy(settings: Settings, running: boolean, channel: string | null): ContentPolicy {
  const onChannel = (id: ModuleId) => moduleActive(id, settings, running) && channelAllowed(id, settings, channel);
  return {
    channelPoints: onChannel('channelPoints'),
    chests: onChannel('chests'),
    drops: moduleActive('drops', settings, running),
  };
}
