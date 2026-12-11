import type { TabPort } from '@/automation/modules/tabModules';
import type { ScanReport, TabRequest } from '@/shared/contentProtocol';

export function chromeTabPort(): TabPort {
  return {
    async listTwitchTabs() {
      const tabs = await chrome.tabs.query({ url: 'https://www.twitch.tv/*' });
      return tabs.filter((t) => t.id !== undefined && t.url).map((t) => ({ id: t.id!, url: t.url! }));
    },
    async scan(tabId, policy, waitForRenderMs) {
      const req: TabRequest = { type: 'TF_SCAN', policy, ...(waitForRenderMs !== undefined && { waitForRenderMs }) };
      try {
        return ((await chrome.tabs.sendMessage(tabId, req)) as ScanReport | null) ?? null;
      } catch {
        return null; // content script not injected yet (tab loading) or tab closed
      }
    },
    async open(url) {
      const tab = await chrome.tabs.create({ url, active: false });
      return tab.id!;
    },
    async reload(tabId) {
      await chrome.tabs.reload(tabId);
    },
    async close(tabId) {
      await chrome.tabs.remove(tabId);
    },
  };
}
