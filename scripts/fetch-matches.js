import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

import { loadConfig } from '../src/config.js';
import { useEnvProxy } from '../src/net.js';
import { createRiotClient } from '../src/riotClient.js';
import { createCache } from '../src/cache.js';
import { getTopPlayers } from '../src/fetch/ladder.js';
import { getMatchIds, getMatch } from '../src/fetch/matches.js';

// Pulls the top of the ladder and their recent matches into the on-disk cache.
// Aggregation happens separately in build-stats.js, so the analysis can be
// rerun without spending API calls.
async function main() {
  useEnvProxy();
  const config = loadConfig();
  const { riotFetch } = createRiotClient(config);
  const cache = createCache(config.cacheDir, true);

  console.log(`Walking the ${config.platform} ladder for up to ${config.maxPlayers} players (down to ${config.minTier})...`);
  const { players, tierCounts } = await getTopPlayers({ riotFetch, config });
  console.log(`Sampled ${players.length} players:`, tierCounts);

  const matchIds = new Set();
  for (const [i, player] of players.entries()) {
    for (const id of await getMatchIds({ puuid: player.puuid, riotFetch, config })) matchIds.add(id);
    if ((i + 1) % 20 === 0) console.log(`  match IDs for ${i + 1}/${players.length} players (${matchIds.size} unique)`);
  }
  console.log(`${matchIds.size} unique matches.`);

  let n = 0;
  for (const matchId of matchIds) {
    await getMatch({ matchId, riotFetch, config, cache });
    n += 1;
    if (n % 50 === 0 || n === matchIds.size) console.log(`  ${n}/${matchIds.size} matches cached`);
  }

  await mkdir(config.cacheDir, { recursive: true });
  await writeFile(
    path.join(config.cacheDir, 'sample.json'),
    JSON.stringify({ fetchedAt: new Date().toISOString(), platform: config.platform, tierCounts, playerCount: players.length })
  );
  console.log('Done. Run `npm run build-stats` next.');
}

main().catch((err) => {
  console.error('Fatal error:', err.stack || err.message);
  process.exitCode = 1;
});
