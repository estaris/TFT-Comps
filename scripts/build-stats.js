import { readdir, readFile, writeFile, mkdir } from 'fs/promises';
import path from 'path';

import { loadConfig } from '../src/config.js';
import { round } from '../src/utils.js';
import { extractBoards } from '../src/analyze/extract.js';
import { clusterBoards } from '../src/analyze/cluster.js';
import { summarizeComp } from '../src/analyze/comps.js';
import { findConditionalLines } from '../src/analyze/conditionals.js';
import { prettifyId } from '../src/analyze/names.js';

function parsePatch(gameVersion) {
  const m = /Releases\/(\d+\.\d+)/.exec(gameVersion || '') || /(\d+)\.(\d+)\./.exec(gameVersion || '');
  if (!m) return null;
  return m[2] !== undefined ? `${m[1]}.${m[2]}` : m[1];
}

function mode(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

// Keeps the newest patch that has a usable share of the data, so a refresh
// right after a patch drops doesn't mix two balance states.
function pickPatch(boards) {
  const byPatch = new Map();
  for (const b of boards) {
    const key = parsePatch(b.gameVersion) ?? b.gameVersion;
    let s = byPatch.get(key);
    if (!s) byPatch.set(key, (s = { key, count: 0, latest: 0 }));
    s.count += 1;
    s.latest = Math.max(s.latest, b.datetime || 0);
  }
  const all = [...byPatch.values()];
  const max = Math.max(...all.map((p) => p.count));
  return all.filter((p) => p.count >= 0.3 * max).sort((a, b) => b.latest - a.latest)[0].key;
}

// Riot's `rarity` has used both 0-4 and 0,1,2,4,6 for 1-5 costs across sets.
function costMapper(boards) {
  const rarityById = new Map();
  for (const b of boards) for (const u of b.units) rarityById.set(u.id, u.rarity);
  const sparse = [...rarityById.values()].some((r) => r >= 5);
  const toCost = (r) => (sparse ? { 0: 1, 1: 2, 2: 3, 4: 4, 6: 5 }[r] ?? Math.min(5, r) : Math.min(5, r + 1));
  return (id) => toCost(rarityById.get(id) ?? 0);
}

async function loadCachedMatches(cacheDir) {
  const matches = [];
  for (const file of await readdir(cacheDir).catch(() => [])) {
    try {
      const data = JSON.parse(await readFile(path.join(cacheDir, file), 'utf8'));
      if (data?.info?.participants) matches.push(data);
    } catch {
      // not a match file
    }
  }
  return matches;
}

async function main() {
  const config = loadConfig();
  const matches = await loadCachedMatches(config.cacheDir);
  const sample = JSON.parse(await readFile(path.join(config.cacheDir, 'sample.json'), 'utf8').catch(() => '{}'));

  let boards = matches.flatMap(extractBoards);
  const setNumber = mode(boards.map((b) => b.setNumber));
  boards = boards.filter((b) => b.setNumber === setNumber);
  const patchKey = pickPatch(boards);
  boards = boards.filter((b) => (parsePatch(b.gameVersion) ?? b.gameVersion) === patchKey);
  const matchCount = new Set(boards.map((b) => b.matchId)).size;
  console.log(`${matches.length} cached matches -> ${matchCount} on set ${setNumber}, patch ${patchKey} (${boards.length} boards).`);

  const costOf = costMapper(boards);
  const minSize = Math.max(10, Math.round(0.0035 * boards.length));
  const clusters = clusterBoards(boards, { minSize });
  const clustered = clusters.reduce((s, c) => s + c.length, 0);
  console.log(`${clusters.length} comps (min ${minSize} games each) covering ${clustered}/${boards.length} boards.`);

  const comps = clusters
    .map((members) => {
      const compBoards = members.map((i) => boards[i]);
      return { boards: compBoards, ...summarizeComp(compBoards, { totalBoards: boards.length, costOf }) };
    })
    .sort((a, b) => b.games - a.games)
    .map((c, i) => ({ id: `c${i + 1}`, ...c }));

  const lines = findConditionalLines(comps);
  console.log(`${lines.length} conditional lines.`);

  // Smallest unit count seen at each trait tier = that tier's breakpoint.
  const breakpoints = {};
  for (const b of boards) {
    for (const t of b.traits) {
      const tiers = (breakpoints[t.id] ||= {});
      tiers[t.tier] = Math.min(tiers[t.tier] ?? Infinity, t.numUnits);
    }
  }

  const ids = new Set();
  for (const b of boards) {
    for (const u of b.units) {
      ids.add(u.id);
      u.items.forEach((it) => ids.add(it));
    }
    b.traits.forEach((t) => ids.add(t.id));
    b.augments.forEach((a) => ids.add(a));
  }
  const labels = Object.fromEntries([...ids].map((id) => [id, prettifyId(id)]));

  const output = {
    generatedAt: new Date().toISOString(),
    platform: sample.platform || config.platform,
    setNumber,
    patch: /^\d+\.\d+$/.test(patchKey) ? patchKey : null,
    sample: {
      players: sample.playerCount ?? null,
      tierCounts: sample.tierCounts ?? null,
      matches: matchCount,
      boards: boards.length,
      clusteredBoards: clustered,
      firstGame: new Date(Math.min(...boards.map((b) => b.datetime))).toISOString(),
      lastGame: new Date(Math.max(...boards.map((b) => b.datetime))).toISOString(),
    },
    comps: comps.map(({ boards: _, ...c }) => c),
    lines,
    breakpoints,
    labels,
    units: Object.fromEntries(
      [...new Set(boards.flatMap((b) => b.units.map((u) => u.id)))].map((id) => [id, { cost: costOf(id) }])
    ),
  };

  await mkdir(config.dataDir, { recursive: true });
  const outFile = path.join(config.dataDir, 'stats.json');
  await writeFile(outFile, JSON.stringify(output));
  console.log(`Wrote ${outFile}: ${comps.length} comps, ${lines.length} lines, overall avg ${round(boards.reduce((s, b) => s + b.placement, 0) / boards.length, 2)}.`);
}

main().catch((err) => {
  console.error('Fatal error:', err.stack || err.message);
  process.exitCode = 1;
});
