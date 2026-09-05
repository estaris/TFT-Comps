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
  const apiKey = env.RIOT_API_KEY;
  if (!apiKey) {
    throw new Error(
      'RIOT_API_KEY is not set. Copy .env.example to .env, fill in your key, and load it ' +
        '(e.g. `node --env-file=.env index.js`) or export it in your shell.'
    );
  }

  return {
    apiKey,
    platform: (env.TFT_PLATFORM || 'NA1').toUpperCase(),
    queue: env.TFT_QUEUE || 'RANKED_TFT',
    leagueTiers: (env.LEAGUE_TIERS || 'CHALLENGER,GRANDMASTER')
      .split(',')
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean),
    maxPlayers: int(env.MAX_PLAYERS, 50),
    matchesPerPlayer: int(env.MATCHES_PER_PLAYER, 10),
    outputFile: env.OUTPUT_FILE || 'comps.json',
    topTraitCount: int(env.TOP_TRAIT_COUNT, 2),
    topUnitsPerComp: int(env.TOP_UNITS_PER_COMP, 8),
    topItemsPerUnit: int(env.TOP_ITEMS_PER_UNIT, 3),
    itemSynergiesOutputFile: env.ITEM_SYNERGIES_OUTPUT_FILE || 'itemSynergies.json',
    minGamesWithItem: int(env.MIN_GAMES_WITH_ITEM, 15),
    minGamesWithoutItem: int(env.MIN_GAMES_WITHOUT_ITEM, 20),
    includeAllParticipants: bool(env.INCLUDE_ALL_PARTICIPANTS, true),
    useCache: bool(env.USE_CACHE, true),
    cacheDir: env.CACHE_DIR || '.cache',
    rateLimit: {
      perSecond: int(env.RATE_LIMIT_PER_SECOND, 18),
      perTwoMinutes: int(env.RATE_LIMIT_PER_2MIN, 95),
    },
    requestTimeoutMs: int(env.REQUEST_TIMEOUT_MS, 15000),
    maxRetries: int(env.MAX_RETRIES, 5),
    dryRun: bool(env.DRY_RUN, false),
  };
}
