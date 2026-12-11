/**
 * DOM adapter for the Channel Points widget under the chat. Only reads what Twitch renders and
 * presses Twitch's own "claim bonus" button; nothing is fabricated.
 */
const SUMMARY = '[data-test-selector="community-points-summary"]';
const BALANCE = '[data-test-selector="copo-balance-string"]';
const BONUS_ARIA = /claim bonus|получить бонус|забрать бонус/i;

export function parseBalance(text: string | null | undefined): number | null {
  if (!text) return null;
  let t = text.replace(/[\s\u00a0\u202f]/g, '').toUpperCase();
  // With a suffix the comma is a decimal mark ("3,4 тыс."), otherwise a thousands separator ("1,234").
  t = /[KMТЫСЛН.]$/.test(t) && /\D/.test(t) ? t.replace(',', '.') : t.replace(/,/g, '');
  const m = /^(\d+(?:\.\d+)?)([KM]|ТЫС\.?|МЛН\.?)?$/.exec(t);
  if (!m) return null;
  const n = Number(m[1]);
  const suffix = m[2] ?? '';
  if (suffix.startsWith('K') || suffix.startsWith('ТЫС')) return Math.round(n * 1_000);
  if (suffix.startsWith('M') || suffix.startsWith('МЛН')) return Math.round(n * 1_000_000);
  return n;
}

/** Abbreviated values ("45.8K") are display-rounded, so small gains are invisible in them. */
export function isExactBalance(text: string | null | undefined): boolean {
  return !!text && /^[\d\s\u00a0\u202f,]+$/.test(text.trim());
}

export function readBalanceText(root: ParentNode): string | null {
  return root.querySelector(`${SUMMARY} ${BALANCE}`)?.textContent?.trim() ?? null;
}

/** Twitch flashes "+50" next to the balance after a successful claim. */
export function readGain(root: ParentNode): number | null {
  const summary = root.querySelector(SUMMARY);
  if (!summary) return null;
  const native = summary.querySelectorAll('.community-points-summary__points-add-text');
  for (const el of native.length ? native : summary.querySelectorAll('*')) {
    if (el.children.length) continue;
    const m = /^\+\s?(\d[\d,\s]*)$/.exec(el.textContent?.trim() ?? '');
    if (m) return Number(m[1]!.replace(/\D/g, ''));
  }
  return null;
}

export function readBalance(root: ParentNode): number | null {
  return parseBalance(root.querySelector(`${SUMMARY} ${BALANCE}`)?.textContent);
}

export function findBonusButton(root: ParentNode): HTMLButtonElement | null {
  const summary = root.querySelector(SUMMARY);
  if (!summary) return null;
  const icon = summary.querySelector('.claimable-bonus__icon');
  const byIcon = icon?.closest('button');
  if (byIcon) return byIcon as HTMLButtonElement;
  for (const b of summary.querySelectorAll('button')) {
    if (BONUS_ARIA.test(b.getAttribute('aria-label') ?? '')) return b as HTMLButtonElement;
  }
  return null;
}

/** null when there is no player on the page. */
export function isVideoPlaying(root: ParentNode): boolean | null {
  const v = root.querySelector('video');
  if (!v) return null;
  return !v.paused && !v.ended && v.readyState > 2;
}
