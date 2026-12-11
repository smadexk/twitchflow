import type { DropProgress } from '@/shared/contentProtocol';

/** DOM adapter for www.twitch.tv/drops/inventory. Presses Twitch's own "Claim" buttons only. */
const CLAIM_TEXT = /^(claim( now)?|получить( сейчас)?|забрать)$/i;

function label(el: Element): string {
  return (el.textContent ?? '').trim();
}

/** Visible text pieces of an element (one per text node), skipping button labels. */
function textLines(el: Element, out: string[] = []): string[] {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      const t = n.textContent?.trim();
      if (t) out.push(t);
    } else if (n.nodeType === 1 && (n as Element).tagName !== 'BUTTON') {
      textLines(n as Element, out);
    }
  }
  return out;
}

export function findClaimButtons(root: ParentNode): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')].filter((b) => CLAIM_TEXT.test(label(b)) && !b.disabled) as HTMLButtonElement[];
}

/** Best-effort reward name: the closest ancestor text that is not the button label itself. */
export function rewardName(button: Element): string {
  let el: Element | null = button.parentElement;
  for (let i = 0; el && i < 5; i++, el = el.parentElement) {
    const found = lines(el).filter((s) => !CLAIM_TEXT.test(s) && !/^(redeem|load more)$/i.test(s));
    if (found.length) return found[0]!.slice(0, 80);
  }
  return 'Drop';
}

const EXPIRED = /no longer available|больше не доступна|больше недоступна/i;
const TIME_TEXT = /^\d+\s*\/\s*\d+\s*(m|h|мин|ч)/i;

/** Rendered lines: innerText skips visually hidden text and keeps block line breaks. */
function lines(el: Element): string[] {
  const it = (el as HTMLElement).innerText;
  const raw = typeof it === 'string' ? it.split('\n') : textLines(el);
  return raw.map((s) => s.trim()).filter(Boolean);
}

const PERCENT_TEXT = /^\d+(\.\d+)?%/;

/** In-progress watch-time drops: native progress bars, skipping expired and completed rewards. */
export function readProgress(root: ParentNode): DropProgress[] {
  const out: DropProgress[] = [];
  for (const bar of root.querySelectorAll('[role="progressbar"]')) {
    const now = Number(bar.getAttribute('aria-valuenow'));
    const max = Number(bar.getAttribute('aria-valuemax') || 100);
    if (!Number.isFinite(now) || !max) continue;
    const percent = Math.round((now / max) * 100);
    if (percent >= 100) continue;
    // Climb only while the container holds this single bar, so text belongs to this reward.
    let block: string[] = [];
    for (let el = bar.parentElement; el && el.querySelectorAll('[role="progressbar"]').length === 1; el = el.parentElement) {
      block = lines(el);
      if (block.some((l) => !TIME_TEXT.test(l) && !PERCENT_TEXT.test(l))) break;
    }
    if (block.some((l) => EXPIRED.test(l))) continue;
    const names = block.filter((l) => !TIME_TEXT.test(l) && !PERCENT_TEXT.test(l)).slice(0, 2);
    const time = block.find((l) => TIME_TEXT.test(l) || PERCENT_TEXT.test(l));
    const label = (names.join(' — ') || 'Drop') + (time ? ` (${time})` : '');
    out.push({ label: label.slice(0, 120), percent });
  }
  return out;
}
