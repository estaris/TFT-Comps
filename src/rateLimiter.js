import { sleep } from './utils.js';

// Enforces both a per-second and a per-two-minute request cap using sliding
// windows of request timestamps, matching how Riot's rate limiter works.
export class RateLimiter {
  constructor({ perSecond, perTwoMinutes }) {
    this.perSecond = perSecond;
    this.perTwoMinutes = perTwoMinutes;
    this.secondWindow = [];
    this.twoMinWindow = [];
  }

  async acquire() {
    for (;;) {
      const now = Date.now();
      this.secondWindow = this.secondWindow.filter((t) => now - t < 1000);
      this.twoMinWindow = this.twoMinWindow.filter((t) => now - t < 120000);

      if (
        this.secondWindow.length < this.perSecond &&
        this.twoMinWindow.length < this.perTwoMinutes
      ) {
        this.secondWindow.push(now);
        this.twoMinWindow.push(now);
        return;
      }

      const waitFor1s =
        this.secondWindow.length >= this.perSecond
          ? 1000 - (now - this.secondWindow[0])
          : 0;
      const waitFor2m =
        this.twoMinWindow.length >= this.perTwoMinutes
          ? 120000 - (now - this.twoMinWindow[0])
          : 0;

      await sleep(Math.max(waitFor1s, waitFor2m, 25));
    }
  }
}
