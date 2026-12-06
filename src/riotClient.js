import { RateLimiter } from './rateLimiter.js';
import { backoffDelay, fetchWithTimeout, sleep } from './utils.js';

// Thin fetch wrapper that: rate-limits outgoing requests to stay under
// Riot's per-key limits, retries on 429 (honoring Retry-After) and 5xx with
// exponential backoff, and throws a descriptive error on anything else.
export function createRiotClient(config) {
  const limiter = new RateLimiter(config.rateLimit);
  const headers = config.apiKey ? { 'X-Riot-Token': config.apiKey } : {};

  async function riotFetch(url) {
    let attempt = 0;

    for (;;) {
      await limiter.acquire();

      let res;
      try {
        res = await fetchWithTimeout(
          url,
          { headers },
          config.requestTimeoutMs
        );
      } catch (err) {
        attempt += 1;
        if (attempt > config.maxRetries) {
          throw new Error(`Network error fetching ${url}: ${err.message}`);
        }
        await sleep(backoffDelay(attempt));
        continue;
      }

      if (res.status === 429) {
        attempt += 1;
        if (attempt > config.maxRetries) {
          throw new Error(`Rate limited too many times fetching ${url}`);
        }
        const retryAfterSec = parseInt(res.headers.get('retry-after') || '1', 10);
        await sleep((Number.isNaN(retryAfterSec) ? 1 : retryAfterSec) * 1000 + 250);
        continue;
      }

      if (res.status >= 500) {
        attempt += 1;
        if (attempt > config.maxRetries) {
          throw new Error(`Server error ${res.status} fetching ${url}`);
        }
        await sleep(backoffDelay(attempt));
        continue;
      }

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Riot API error ${res.status} for ${url}: ${body}`);
      }

      return res.json();
    }
  }

  return { riotFetch };
}
