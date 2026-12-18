// Fixed-window rate limits, per client and overall. In memory: enough for one engine process.

export class RateLimiter {
  private readonly windowMs: number;
  private readonly perClient: number;
  private readonly overall: number;
  private windowStart = 0;
  private total = 0;
  private counts = new Map<string, number>();

  constructor(windowMs: number, perClient: number, overall: number) {
    this.windowMs = windowMs;
    this.perClient = perClient;
    this.overall = overall;
  }

  /** Records a request. Returns false when the client or the whole service is over its limit. */
  take(client: string, now = Date.now()): boolean {
    if (now - this.windowStart >= this.windowMs) {
      this.windowStart = now;
      this.total = 0;
      this.counts.clear();
    }
    const used = this.counts.get(client) ?? 0;
    if (used >= this.perClient || this.total >= this.overall) return false;
    this.counts.set(client, used + 1);
    this.total += 1;
    return true;
  }
}
