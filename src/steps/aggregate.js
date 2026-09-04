import { round } from '../utils.js';
import { classifyLevelingPattern, classifyParticipant, isSynergyTrait, prettifyId } from './classifyComps.js';

// Below this play rate (fraction of a comp's boards), a unit/trait is
// treated as flex/noise rather than part of the comp's identifiable board.
const MIN_UNIT_PLAY_RATE = 0.15;
const MIN_ITEM_PLAY_RATE = 0.15;

// Most common key in a Map(key -> count) -- used both for a trait's typical
// tier (bronze/silver/gold/prismatic) and, below, its typical active unit
// count and a comp's typical leveling pattern.
function mostCommon(counts) {
  let best = null;
  let bestCount = -1;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best;
}

// Tallies which units (and, per unit, which items) actually show up on the
// boards grouped into one comp, e.g. for a "comp card" style board preview.
function summarizeUnits(members, { topUnitsPerComp, topItemsPerUnit }) {
  const totalBoards = members.length;
  const unitStats = new Map(); // characterId -> { count, tierSum, rarity, items: Map(itemId -> count) }

  for (const m of members) {
    for (const u of m.units || []) {
      let stat = unitStats.get(u.characterId);
      if (!stat) {
        stat = { count: 0, tierSum: 0, rarity: u.rarity, items: new Map() };
        unitStats.set(u.characterId, stat);
      }
      stat.count += 1;
      stat.tierSum += u.tier || 1;
      for (const item of u.items || []) {
        stat.items.set(item, (stat.items.get(item) || 0) + 1);
      }
    }
  }

  return [...unitStats.entries()]
    .map(([id, stat]) => ({
      id: prettifyId(id),
      rarity: stat.rarity,
      playRate: round(stat.count / totalBoards, 4),
      avgStar: round(stat.tierSum / stat.count, 2),
      items: [...stat.items.entries()]
        .map(([itemId, count]) => ({ id: prettifyId(itemId), playRate: round(count / stat.count, 4) }))
        .filter((item) => item.playRate >= MIN_ITEM_PLAY_RATE)
        .sort((a, b) => b.playRate - a.playRate)
        .slice(0, topItemsPerUnit),
    }))
    .filter((unit) => unit.playRate >= MIN_UNIT_PLAY_RATE)
    .sort((a, b) => b.playRate - a.playRate)
    .slice(0, topUnitsPerComp);
}

// Tallies active synergy traits across a comp's boards, e.g. for showing
// bronze/silver/gold/prismatic trait pills alongside the board preview.
// `numUnits` is the trait's typical active unit count (e.g. 3 for a comp
// that usually hits Elderwood's 3-unit breakpoint) -- more meaningful to a
// player deciding what to build toward than the raw play-rate percentage.
function summarizeTraits(members) {
  const totalBoards = members.length;
  const traitStats = new Map(); // name -> { count, styleCounts, numUnitsCounts }

  for (const m of members) {
    for (const t of m.traits || []) {
      if (t.tierCurrent <= 0 || !isSynergyTrait(t.name)) continue;
      let stat = traitStats.get(t.name);
      if (!stat) {
        stat = { count: 0, styleCounts: new Map(), numUnitsCounts: new Map() };
        traitStats.set(t.name, stat);
      }
      stat.count += 1;
      stat.styleCounts.set(t.style, (stat.styleCounts.get(t.style) || 0) + 1);
      stat.numUnitsCounts.set(t.numUnits, (stat.numUnitsCounts.get(t.numUnits) || 0) + 1);
    }
  }

  return [...traitStats.entries()]
    .map(([name, stat]) => ({
      id: prettifyId(name),
      playRate: round(stat.count / totalBoards, 4),
      style: mostCommon(stat.styleCounts),
      numUnits: mostCommon(stat.numUnitsCounts),
    }))
    .sort((a, b) => b.playRate - a.playRate);
}

// A comp's typical leveling pattern (2-Cost Reroll / 3-Cost Reroll / Fast 8
// / Fast 9), as the most common per-participant classification among its
// members -- see classifyLevelingPattern for the derivation and its caveats.
function summarizeLevelingPattern(members) {
  const counts = new Map();
  for (const m of members) {
    const pattern = classifyLevelingPattern(m);
    counts.set(pattern, (counts.get(pattern) || 0) + 1);
  }
  return mostCommon(counts);
}

// Step 6: group participants by comp, compute avg placement/top-4 rate/play
// count, and summarize each comp's typical board (units, items, traits).
export function aggregateComps(participants, { topTraitCount, topUnitsPerComp = 8, topItemsPerUnit = 3 } = {}) {
  const groups = new Map();

  for (const p of participants) {
    const comp = classifyParticipant(p, { topTraitCount });
    if (!groups.has(comp)) groups.set(comp, []);
    groups.get(comp).push(p);
  }

  const result = {};
  for (const [comp, members] of groups) {
    const playCount = members.length;
    const avgPlacement = members.reduce((sum, m) => sum + m.placement, 0) / playCount;
    const top4Count = members.filter((m) => m.placement <= 4).length;

    result[comp] = {
      playCount,
      avgPlacement: round(avgPlacement, 2),
      top4Rate: round(top4Count / playCount, 4),
      traits: summarizeTraits(members),
      units: summarizeUnits(members, { topUnitsPerComp, topItemsPerUnit }),
      levelingPattern: summarizeLevelingPattern(members),
    };
  }

  // Sort by play count descending so the most common comps lead the output.
  return Object.fromEntries(
    Object.entries(result).sort(([, a], [, b]) => b.playCount - a.playCount)
  );
}
