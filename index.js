import { writeFile } from 'fs/promises';

import { loadConfig } from './src/config.js';
import { createRiotClient } from './src/riotClient.js';
import { createCache } from './src/cache.js';
import { getApexPlayers } from './src/steps/getLadder.js';
import { attachPuuids } from './src/steps/getPuuids.js';
import { getMatchIdsForPuuid, getMatchDetails } from './src/steps/getMatches.js';
import { extractParticipants } from './src/steps/extractParticipants.js';
import { filterToCurrentPatch } from './src/steps/filterPatch.js';
import { aggregateComps } from './src/steps/aggregate.js';
import { computeItemSynergies } from './src/steps/computeItemSynergies.js';

async function main() {
  const config = loadConfig();
  const riotFetch = createRiotClient(config).riotFetch;
  const cache = createCache(config.cacheDir, config.useCache);

  console.log(
    `Config: platform=${config.platform} queue=${config.queue} tiers=${config.leagueTiers.join(',')} ` +
      `maxPlayers=${config.maxPlayers} matchesPerPlayer=${config.matchesPerPlayer} dryRun=${config.dryRun}`
  );

  // Step 1: apex ladder(s).
  console.log(`Fetching ${config.leagueTiers.join(' + ')} ladder(s)...`);
  const apexEntries = await getApexPlayers({ riotFetch, config });
  console.log(`Sampling ${apexEntries.length} players.`);

  // Step 2: PUUIDs.
  console.log('Resolving PUUIDs...');
  const players = await attachPuuids({ entries: apexEntries, riotFetch, config, cache });
  const seedPuuids = new Set(players.map((p) => p.puuid));

  if (config.dryRun) {
    console.log(`Dry run: resolved ${players.length} players, stopping before match calls.`);
    console.log(players.slice(0, 3));
    return;
  }

  // Step 3a: recent match IDs per player, deduped (apex-tier players share
  // lobbies with each other constantly).
  console.log('Fetching recent match IDs...');
  const matchIdSet = new Set();
  for (const player of players) {
    const ids = await getMatchIdsForPuuid({ puuid: player.puuid, riotFetch, config });
    for (const id of ids) matchIdSet.add(id);
  }
  const matchIds = [...matchIdSet];
  console.log(`${matchIds.length} unique matches to fetch.`);

  // Step 3b + 4: full match details -> extracted participants.
  console.log('Fetching match details and extracting participants...');
  const allParticipants = [];
  let fetched = 0;
  for (const matchId of matchIds) {
    const match = await getMatchDetails({ matchId, riotFetch, config, cache });
    const participants = extractParticipants(match, {
      includeAllParticipants: config.includeAllParticipants,
      seedPuuids,
    });
    allParticipants.push(...participants);

    fetched += 1;
    if (fetched % 25 === 0 || fetched === matchIds.length) {
      console.log(`  ${fetched}/${matchIds.length} matches processed`);
    }
  }
  console.log(`Extracted ${allParticipants.length} participant records.`);

  // Step 6a: filter to current patch.
  const { currentPatch, filtered, versionCounts } = filterToCurrentPatch(allParticipants);
  console.log(`Detected current patch: ${currentPatch}`);
  console.log('Version breakdown:', versionCounts);
  console.log(`${filtered.length} participant records on current patch.`);

  // `game_version` is occasionally a broken/placeholder string on Riot's
  // end (seen live: "TFT Unreal Version ?.?.?.?") -- `tft_set_number` is a
  // separate, reliably-populated field, so surface it too rather than only
  // ever showing whatever game_version happens to contain.
  const setCounts = new Map();
  for (const p of filtered) setCounts.set(p.tftSetNumber, (setCounts.get(p.tftSetNumber) || 0) + 1);
  const currentSet = [...setCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  console.log(`Detected current set: ${currentSet}`);

  // Step 5 + 6b: classify into comps (by trait signature + carry unit) and aggregate.
  const comps = aggregateComps(filtered, {
    topTraitCount: config.topTraitCount,
    topUnitsPerComp: config.topUnitsPerComp,
    topItemsPerUnit: config.topItemsPerUnit,
  });

  const output = {
    generatedAt: new Date().toISOString(),
    platform: config.platform,
    queue: config.queue,
    currentPatch,
    currentSet,
    playersSampled: players.length,
    matchesFetched: matchIds.length,
    participantsAnalyzed: filtered.length,
    comps,
  };

  await writeFile(config.outputFile, JSON.stringify(output, null, 2));
  console.log(`Wrote ${Object.keys(comps).length} comps to ${config.outputFile}`);

  // Step 7: conditional-item synergies (Emblems/Artifacts), independent of
  // comp classification -- feeds the separate Conditional Comps page.
  const itemSynergies = computeItemSynergies(filtered, {
    minGamesWith: config.minGamesWithItem,
    minGamesWithout: config.minGamesWithoutItem,
  });
  const itemSynergiesOutput = {
    generatedAt: output.generatedAt,
    platform: config.platform,
    queue: config.queue,
    currentPatch,
    currentSet,
    participantsAnalyzed: filtered.length,
    minGamesWith: config.minGamesWithItem,
    minGamesWithout: config.minGamesWithoutItem,
    synergies: itemSynergies,
  };
  await writeFile(config.itemSynergiesOutputFile, JSON.stringify(itemSynergiesOutput, null, 2));
  console.log(`Wrote ${itemSynergies.length} item synergies to ${config.itemSynergiesOutputFile}`);
}

main().catch((err) => {
  console.error('Fatal error:', err.stack || err.message);
  process.exitCode = 1;
});
