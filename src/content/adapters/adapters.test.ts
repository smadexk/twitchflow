// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { findBonusButton, isExactBalance, parseBalance, readBalance, readGain } from './channelPoints';
import { beforeAll } from 'vitest';
import { findClaimButtons, readProgress, rewardName } from './drops';

// happy-dom's innerText has no layout: emulate browser line breaks per block and hide [hidden] text.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'innerText', {
    configurable: true,
    get(this: HTMLElement) {
      const out: string[] = [];
      const walk = (n: Node) => {
        if (n.nodeType === 3) return void (n.textContent?.trim() && out.push(n.textContent.trim()));
        if (n.nodeType === 1 && !(n as Element).hasAttribute('hidden')) n.childNodes.forEach(walk);
      };
      walk(this);
      return out.join('\n');
    },
  });
});

const html = (s: string) => {
  document.body.innerHTML = s;
  return document;
};

describe('channel points adapter', () => {
  it('parses Twitch balance formats', () => {
    expect(parseBalance('1,234')).toBe(1234);
    expect(parseBalance('12.5K')).toBe(12500);
    expect(parseBalance('1.2M')).toBe(1200000);
    expect(parseBalance('3,4 тыс.')).toBe(3400);
    expect(parseBalance('1 234')).toBe(1234);
    expect(parseBalance('3.4 тыс.')).toBe(3400);
    expect(parseBalance('')).toBeNull();
    expect(parseBalance('Points')).toBeNull();
    expect(isExactBalance('1,234')).toBe(true);
    expect(isExactBalance('45.8K')).toBe(false);
  });

  it('reads balance and bonus button only inside the summary widget', () => {
    const d = html(`
      <button><div class="claimable-bonus__icon"></div></button>
      <div data-test-selector="community-points-summary">
        <button aria-label="Points Balance"><span data-test-selector="copo-balance-string">850</span></button>
      </div>`);
    expect(readBalance(d)).toBe(850);
    expect(findBonusButton(d)).toBeNull();
    d.querySelector('[data-test-selector="community-points-summary"]')!.insertAdjacentHTML(
      'beforeend', '<button aria-label="Claim Bonus"><div class="claimable-bonus__icon"></div></button>');
    expect(findBonusButton(d)?.getAttribute('aria-label')).toBe('Claim Bonus');
    expect(readGain(d)).toBeNull();
    d.querySelector('[data-test-selector="community-points-summary"]')!.insertAdjacentHTML('beforeend', '<div><span>+50</span></div>');
    expect(readGain(d)).toBe(50);
  });
});

describe('drops adapter', () => {
  it('finds enabled Claim buttons with reward names and in-progress bars', () => {
    const d = html(`
      <div><div><p>Winter Skin</p><button>Claim Now</button></div></div>
      <div><p>Old Item</p><button disabled>Claim</button></div>
      <div><p>Campaign</p><button>Redeem</button></div>
      <div><p>MYSTERY BADGE</p><p>Poké Ball</p><div><p>20/60m (Day 1)</p><div role="progressbar" aria-valuenow="33.3" aria-valuemax="100"><span hidden>33</span><span hidden>% of 2 hours</span></div></div></div>
      <div><p>Santa Hat</p><div><p>22% of 2 hours</p><div role="progressbar" aria-valuenow="22" aria-valuemax="100"></div></div></div>
      <div><p>This reward is no longer available.</p><p>100 Comp Points</p><div role="progressbar" aria-valuenow="38" aria-valuemax="100"></div></div>
      <div><p>Done</p><div role="progressbar" aria-valuenow="100" aria-valuemax="100"></div></div>`);
    const buttons = findClaimButtons(d);
    expect(buttons).toHaveLength(1);
    expect(rewardName(buttons[0]!)).toBe('Winter Skin');
    expect(readProgress(d)).toEqual([
      { label: 'MYSTERY BADGE — Poké Ball (20/60m (Day 1))', percent: 33 },
      { label: 'Santa Hat (22% of 2 hours)', percent: 22 },
    ]);
  });
});
