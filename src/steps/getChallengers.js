// Step 1: pull the Challenger ladder for a platform via tft-league-v1.
export async function getChallengerPlayers({ riotFetch, config }) {
  const base = `https://${config.platform.toLowerCase()}.api.riotgames.com`;
  const url = `${base}/tft/league/v1/challenger?queue=${encodeURIComponent(config.queue)}`;

  const data = await riotFetch(url);
  const entries = data.entries || [];

  // Highest LP first, then cap to the configured sample size.
  entries.sort((a, b) => (b.leaguePoints ?? 0) - (a.leaguePoints ?? 0));
  return entries.slice(0, config.maxPlayers);
}
