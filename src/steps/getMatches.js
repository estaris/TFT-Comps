import { platformToRegion } from '../regions.js';

// Step 3a: recent match IDs for one player, via tft-match-v1.
export async function getMatchIdsForPuuid({ puuid, riotFetch, config }) {
  const region = platformToRegion(config.platform);
  const base = `https://${region}.api.riotgames.com`;
  const url = `${base}/tft/match/v1/matches/by-puuid/${puuid}/ids?count=${config.matchesPerPlayer}`;
  return riotFetch(url);
}

// Step 3b: full match details, via tft-match-v1. Cached since match data is
// immutable once the game is complete.
export async function getMatchDetails({ matchId, riotFetch, config, cache }) {
  const cacheKey = `match:${matchId}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const region = platformToRegion(config.platform);
  const base = `https://${region}.api.riotgames.com`;
  const url = `${base}/tft/match/v1/matches/${matchId}`;
  const data = await riotFetch(url);
  await cache.set(cacheKey, data);
  return data;
}
