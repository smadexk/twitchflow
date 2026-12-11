import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rateLimiter';
import { fakeClock } from '@/test/fakeClock';

describe('RateLimiter', () => {
  it('waits for refill when bucket is empty', async () => {
    const clock = fakeClock();
    const rl = new RateLimiter(2, 1 / 1000, clock);
    await rl.acquire();
    await rl.acquire();
    expect(clock.t).toBe(0);
    await rl.acquire();
    expect(clock.t).toBe(1000);
  });

  it('blocks until server reset when remaining hits zero', async () => {
    const clock = fakeClock(10_000);
    const rl = new RateLimiter(800, 800 / 60_000, clock);
    rl.observe(0, 70);
    await rl.acquire();
    expect(clock.t).toBeGreaterThanOrEqual(70_000);
  });
});
