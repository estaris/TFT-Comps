const TIER_ENDPOINTS = {
  CHALLENGER: 'challenger',
  GRANDMASTER: 'grandmaster',
  MASTER: 'master',
};

// Step 1: pull the apex-tier ladder(s) for a platform via tft-league-v1.
//
// Challenger alone can be a thin sample on some platforms/queues (NA1's
// Challenger tier, for example, can be a couple dozen players depending on
// where the ladder sits in the season) -- merging in Grandmaster (and
// optionally Master) gives a meaningfully larger, still high-elo pool.
// Configure which tiers to pull via LEAGUE_TIERS (see .env.example).
export async function getApexPlayers({ riotFetch, config }) {
  const base = `https://${config.platform.toLowerCase()}.api.riotgames.com`;
  const entries = [];

  for (const tier of config.leagueTiers) {
    const endpoint = TIER_ENDPOINTS[tier];
    if (!endpoint) {
      console.warn(`Unknown league tier "${tier}" in LEAGUE_TIERS -- skipping.`);
      continue;
    }

    const url = `${base}/tft/league/v1/${endpoint}?queue=${encodeURIComponent(config.queue)}`;
    const data = await riotFetch(url);
    for (const entry of data.entries || []) {
      entries.push({ ...entry, tier });
    }
  }

  // Highest LP first (across tiers -- a high-LP Grandmaster can outrank a
  // low-LP Challenger), then cap to the configured sample size.
  entries.sort((a, b) => (b.leaguePoints ?? 0) - (a.leaguePoints ?? 0));
  return entries.slice(0, config.maxPlayers);
}
