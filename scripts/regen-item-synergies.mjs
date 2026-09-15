// Offline regen of itemSynergies.json from already-cached match data --
// no Riot API calls. Useful after a computeItemSynergies.js logic change
// (thresholds, rarity filter, etc.) that doesn't need fresh matches.
//
// Usage: node --env-file=.env scripts/regen-item-synergies.mjs
import { readdir, readFile, writeFile } from 'fs/promises';
import path from 'path';

import { loadConfig } from '../src/config.js';
import { extractParticipants } from '../src/steps/extractParticipants.js';
import { filterToCurrentPatch } from '../src/steps/filterPatch.js';
import { computeItemSynergies } from '../src/steps/computeItemSynergies.js';

async function main() {
  const config = loadConfig();

  const files = await readdir(config.cacheDir);
  const allParticipants = [];
  let matchFiles = 0;

  for (const file of files) {
    const raw = await readFile(path.join(config.cacheDir, file), 'utf8');
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      continue;
    }
    // The cache is a flat key->value store shared with non-match lookups
    // (e.g. puuid resolution) -- only a real match-v1 response has this shape.
    if (!data?.metadata?.match_id || !data?.info?.participants) continue;

    matchFiles += 1;
    allParticipants.push(...extractParticipants(data, { includeAllParticipants: config.includeAllParticipants }));
  }
  console.log(`Loaded ${matchFiles} cached matches, ${allParticipants.length} participant records.`);

  const { currentPatch, filtered } = filterToCurrentPatch(allParticipants);
  console.log(`Current patch: ${currentPatch}, ${filtered.length} participants after filter.`);

  const setCounts = new Map();
  for (const p of filtered) setCounts.set(p.tftSetNumber, (setCounts.get(p.tftSetNumber) || 0) + 1);
  const currentSet = [...setCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const itemSynergies = computeItemSynergies(filtered, {
    minGamesWith: config.minGamesWithItem,
    minGamesWithout: config.minGamesWithoutItem,
  });

  const output = {
    generatedAt: new Date().toISOString(),
    platform: config.platform,
    queue: config.queue,
    currentPatch,
    currentSet,
    participantsAnalyzed: filtered.length,
    minGamesWith: config.minGamesWithItem,
    minGamesWithout: config.minGamesWithoutItem,
    synergies: itemSynergies,
  };

  await writeFile(config.itemSynergiesOutputFile, JSON.stringify(output, null, 2));
  console.log(`Wrote ${itemSynergies.length} item synergies to ${config.itemSynergiesOutputFile}`);
}

main().catch((err) => {
  console.error('Fatal error:', err.stack || err.message);
  process.exitCode = 1;
});
