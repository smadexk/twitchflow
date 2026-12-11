import type { Settings, NOTIFICATION_CATEGORIES } from '@/storage/schema';

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export interface NotifyPort {
  show(title: string, message: string): Promise<void>;
}

export function shouldNotify(settings: Settings, category: NotificationCategory, important: boolean): boolean {
  const n = settings.notifications;
  return n.enabled && !n.muted && n.categories.includes(category) && (!n.importantOnly || important);
}

export function chromeNotifyPort(): NotifyPort {
  return {
    async show(title, message) {
      await chrome.notifications.create({ type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title, message });
    },
  };
}
