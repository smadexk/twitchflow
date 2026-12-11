/**
 * Token bucket that also honours Twitch's Ratelimit-Remaining / Ratelimit-Reset headers.
 * Helix grants ~800 points per minute per (client, user) pair; most calls cost 1 point.
 */
export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

export class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  private blockedUntil = 0;

  constructor(
    private readonly capacity = 800,
    private readonly refillPerMs = 800 / 60_000,
    private readonly clock: Clock = realClock,
  ) {
    this.tokens = capacity;
    this.lastRefill = clock.now();
  }

  private refill() {
    const now = this.clock.now();
    this.tokens = Math.min(this.capacity, this.tokens + (now - this.lastRefill) * this.refillPerMs);
    this.lastRefill = now;
  }

  async acquire(cost = 1): Promise<void> {
    for (;;) {
      const now = this.clock.now();
      if (now < this.blockedUntil) {
        await this.clock.sleep(this.blockedUntil - now);
        continue;
      }
      this.refill();
      if (this.tokens >= cost) {
        this.tokens -= cost;
        return;
      }
      await this.clock.sleep(Math.ceil((cost - this.tokens) / this.refillPerMs));
    }
  }

  /** Sync with server-reported state. resetEpochSec is a Unix timestamp in seconds. */
  observe(remaining: number | null, resetEpochSec: number | null) {
    if (remaining === null) return;
    this.refill();
    this.tokens = Math.min(this.tokens, remaining);
    if (remaining <= 0 && resetEpochSec !== null) {
      this.blockedUntil = Math.max(this.blockedUntil, resetEpochSec * 1000);
    }
  }
}
