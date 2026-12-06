function bool(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true';
}

function int(value, fallback) {
  if (value === undefined || value === '') return fallback;
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
}

export function loadConfig(env = process.env) {
  return {
    // Optional: when unset, no key header is sent, for setups where an
    // outbound proxy injects the key.
    apiKey: env.RIOT_API_KEY || null,
    platform: (env.TFT_PLATFORM || 'NA1').toUpperCase(),
    queue: env.TFT_QUEUE || 'RANKED_TFT',
    maxPlayers: int(env.MAX_PLAYERS, 100),
    minTier: (env.MIN_TIER || 'PLATINUM').toUpperCase(),
    matchesPerPlayer: int(env.MATCHES_PER_PLAYER, 15),
    matchMaxAgeDays: int(env.MATCH_MAX_AGE_DAYS, 14),
    cacheDir: env.CACHE_DIR || '.cache',
    dataDir: env.DATA_DIR || 'site/data',
    rateLimit: {
      perSecond: int(env.RATE_LIMIT_PER_SECOND, 18),
      perTwoMinutes: int(env.RATE_LIMIT_PER_2MIN, 95),
    },
    requestTimeoutMs: int(env.REQUEST_TIMEOUT_MS, 15000),
    maxRetries: int(env.MAX_RETRIES, 5),
  };
}
