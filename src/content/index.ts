import { detectPageType } from './pageType';
import { createLogger } from '@/logging/logger';
import { findBonusButton, isVideoPlaying, readBalance } from './adapters/channelPoints';
import { findClaimButtons, readProgress, rewardName } from './adapters/drops';
import { NO_POLICY, type ContentEvent, type ContentPolicy, type ContentRequest, type ScanReport, type TabRequest } from '@/shared/contentProtocol';

const log = createLogger('content');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitFor(cond: () => boolean, timeoutMs: number, stepMs = 250): Promise<boolean> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (cond()) return true;
    await sleep(stepMs);
  }
  return cond();
}

let policy: ContentPolicy = NO_POLICY;
let claimingChest = false;
let claimingDrops = false;
let lastReportedBalance: { channel: string; balance: number } | null = null;

const page = () => detectPageType(location.pathname);
const channel = () => (page() === 'channel' ? location.pathname.split('/').filter(Boolean)[0]!.toLowerCase() : null);

function send(req: ContentRequest): Promise<unknown> {
  return chrome.runtime.sendMessage(req).catch(() => undefined);
}
const emit = (event: ContentEvent) => void send({ type: 'TF_CONTENT_EVENT', event });

async function refreshPolicy() {
  const p = (await send({ type: 'TF_CONTENT_HELLO' })) as ContentPolicy | undefined;
  policy = p ?? NO_POLICY;
}

/** Presses Twitch's bonus button; success requires the button to disappear and the balance to grow. */
async function claimChest(): Promise<boolean> {
  const ch = channel();
  const btn = findBonusButton(document);
  if (!ch || !btn || claimingChest) return false;
  claimingChest = true;
  try {
    const before = readBalance(document);
    btn.click();
    const gone = await waitFor(() => !findBonusButton(document), 5_000);
    await waitFor(() => (readBalance(document) ?? 0) > (before ?? Infinity), 8_000);
    const after = readBalance(document);
    const confirmed = gone && before !== null && after !== null && after > before;
    emit({ kind: 'chestClaimed', channel: ch, before, after, confirmed });
    log.info('chest click', { channel: ch, confirmed });
    return confirmed;
  } finally {
    claimingChest = false;
  }
}

function reportBalance() {
  const ch = channel();
  const balance = readBalance(document);
  if (!ch || balance === null) return;
  if (lastReportedBalance?.channel === ch && lastReportedBalance.balance === balance) return;
  lastReportedBalance = { channel: ch, balance };
  emit({ kind: 'balance', channel: ch, balance });
}

/** Presses each "Claim" button on the inventory page; confirmed when Twitch removes the button. */
async function claimDrops(): Promise<string[]> {
  if (claimingDrops || page() !== 'dropsInventory') return [];
  claimingDrops = true;
  const claimed: string[] = [];
  try {
    for (let i = 0; i < 20; i++) {
      const btn = findClaimButtons(document)[0];
      if (!btn) break;
      const reward = rewardName(btn);
      btn.click();
      const confirmed = await waitFor(() => !btn.isConnected || !findClaimButtons(document).includes(btn), 8_000);
      emit({ kind: 'dropClaimed', reward, confirmed });
      if (!confirmed) break;
      claimed.push(reward);
      await sleep(1_500);
    }
  } finally {
    claimingDrops = false;
  }
  return claimed;
}

async function scan(req: TabRequest): Promise<ScanReport> {
  policy = req.policy;
  const p = page();
  if (req.waitForRenderMs) {
    await waitFor(
      () =>
        p === 'dropsInventory'
          ? !!document.querySelector('main [role="progressbar"], main button')
          : readBalance(document) !== null,
      req.waitForRenderMs,
    );
  }
  let chestsClaimed = 0;
  if (policy.chests && (await claimChest())) chestsClaimed++;
  if (policy.channelPoints) reportBalance();
  const dropsClaimed = policy.drops ? await claimDrops() : [];
  return {
    page: p,
    channel: channel(),
    balance: readBalance(document),
    playing: isVideoPlaying(document),
    chestsClaimed,
    dropsClaimed,
    dropsInProgress: p === 'dropsInventory' ? readProgress(document) : [],
  };
}

chrome.runtime.onMessage.addListener((msg: TabRequest, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || msg?.type !== 'TF_SCAN') return false;
  scan(msg).then(sendResponse, (err: unknown) => {
    log.warn('scan failed', { error: String(err) });
    sendResponse(null);
  });
  return true;
});

// Between alarm ticks the tab reacts by itself, so a chest is claimed seconds after it appears.
const tick = () => {
  if (policy.chests && findBonusButton(document)) void claimChest();
  if (policy.channelPoints) reportBalance();
  if (policy.drops && page() === 'dropsInventory' && findClaimButtons(document).length) void claimDrops();
};
let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    tick();
  }, 1_000);
}).observe(document.body, { childList: true, subtree: true });
setInterval(tick, 30_000);
chrome.storage.onChanged.addListener(() => void refreshPolicy());
void refreshPolicy().then(tick);
log.debug('content script loaded', { page: page() });
