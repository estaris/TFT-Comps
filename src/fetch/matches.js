import { platformToRegion } from '../regions.js';

function regionBase(config) {
  return `https://${platformToRegion(config.platform)}.api.riotgames.com/tft/match/v1/matches`;
}

export async function getMatchIds({ puuid, riotFetch, config }) {
  const startTime = Math.floor(Date.now() / 1000) - config.matchMaxAgeDays * 86400;
  const url = `${regionBase(config)}/by-puuid/${puuid}/ids?count=${config.matchesPerPlayer}&startTime=${startTime}`;
  return riotFetch(url);
}

// Match details never change once a game ends, so they're cached on disk and
// reused across refreshes.
export async function getMatch({ matchId, riotFetch, config, cache }) {
  const key = `match:${matchId}`;
  const cached = await cache.get(key);
  if (cached) return cached;
  const data = await riotFetch(`${regionBase(config)}/${matchId}`);
  await cache.set(key, data);
  return data;
}
