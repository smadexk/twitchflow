import type { AccountPorts } from '@/accounts/service';
import type { HistoryStore } from '@/storage/history';

export function chromeAccountPorts(history: HistoryStore): AccountPorts {
  return {
    async readSessionLogin() {
      // Only the public `login` cookie is read; auth-token cookies are never touched.
      const c = await chrome.cookies.get({ url: 'https://www.twitch.tv', name: 'login' });
      return c?.value ? decodeURIComponent(c.value) : null;
    },
    redirectUri: () => chrome.identity.getRedirectURL(),
    async launchAuthFlow(url, interactive) {
      const res = await chrome.identity.launchWebAuthFlow({ url, interactive });
      if (!res) throw new Error('Авторизация отменена');
      return res;
    },
    fetchImpl: (...a) => fetch(...a),
    deleteHistory: async (id) => void (await history.deleteAccount(id)),
    now: () => Date.now(),
  };
}
