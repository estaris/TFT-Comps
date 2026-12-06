const APEX_TIERS = ['CHALLENGER', 'GRANDMASTER', 'MASTER'];
const DIVISION_TIERS = ['DIAMOND', 'EMERALD', 'PLATINUM', 'GOLD', 'SILVER', 'BRONZE', 'IRON'];
const DIVISIONS = ['I', 'II', 'III', 'IV'];

// Walks the ranked ladder from the top down until it has `maxPlayers` active
// players or passes `minTier`. Early in a set the apex tiers can be nearly
// empty, so a fixed "Challenger + Grandmaster" pool would leave nothing to
// sample from.
export async function getTopPlayers({ riotFetch, config }) {
  const base = `https://${config.platform.toLowerCase()}.api.riotgames.com/tft/league/v1`;
  const queue = encodeURIComponent(config.queue);
  const players = [];
  const tierCounts = {};
  const done = () => players.length >= config.maxPlayers;

  function add(entries, tier) {
    const active = entries
      .filter((e) => e.puuid && !e.inactive)
      .sort((a, b) => (b.leaguePoints ?? 0) - (a.leaguePoints ?? 0));
    for (const e of active) {
      if (done()) break;
      players.push({ puuid: e.puuid, tier, rank: e.rank, leaguePoints: e.leaguePoints });
      tierCounts[tier] = (tierCounts[tier] || 0) + 1;
    }
  }

  for (const tier of APEX_TIERS) {
    if (done()) break;
    const data = await riotFetch(`${base}/${tier.toLowerCase()}?queue=${queue}`);
    add(data.entries || [], tier);
    if (tier === config.minTier) return { players, tierCounts };
  }

  for (const tier of DIVISION_TIERS) {
    for (const division of DIVISIONS) {
      for (let page = 1; !done(); page += 1) {
        const entries = await riotFetch(`${base}/entries/${tier}/${division}?queue=${queue}&page=${page}`);
        if (!entries.length) break;
        add(entries, tier);
      }
      if (done()) return { players, tierCounts };
    }
    if (tier === config.minTier) break;
  }

  return { players, tierCounts };
}
