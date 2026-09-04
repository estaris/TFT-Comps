import { round } from '../utils.js';
import { prettifyId } from './classifyComps.js';

// TFT's two "conditional" item categories -- an emblem outright grants a
// trait, an artifact grants a build-around effect -- either can make an
// otherwise-unplayed unit viable, or unlock a comp that wouldn't otherwise
// exist, in a way an ordinary component/completed item doesn't. Riot's raw
// item ids mark both distinctly and consistently across sets (e.g.
// "DA_18_EmblemBrawler", "DA_Artifact_Dawncore"), so this is a simple, sturdy
// substring check rather than a hardcoded item list that would go stale
// every set rotation.
export function conditionalItemType(rawId) {
  if (!rawId) return null;
  if (/emblem/i.test(rawId)) return 'emblem';
  if (/artifact/i.test(rawId)) return 'artifact';
  return null;
}

// Step 7 (independent of comp classification): for every (unit, conditional
// item) pairing actually observed, compares the average placement of games
// where that unit held the item against games where it didn't -- i.e. does
// this specific pairing meaningfully outperform the unit's own baseline,
// not just "is it popular." A positive `placementDelta` means holding the
// item placed better on average (placement is 1-8, lower is better, so
// this is avgPlacementWithout minus avgPlacementWith).
//
// Both sides of the comparison need a real sample to mean anything --
// `minGamesWith` guards the interesting side (enough games actually running
// the pairing), `minGamesWithout` guards the baseline (skips units so rare
// outside this pairing that "without" is itself noise).
export function computeItemSynergies(participants, { minGamesWith = 8, minGamesWithout = 8 } = {}) {
  // Universe of conditional items actually seen, so "without" is only
  // tallied for items that exist in this data -- not every emblem/artifact
  // in the game, most of which no participant here ever equipped.
  const conditionalItems = new Map(); // raw item id -> type
  for (const p of participants) {
    for (const u of p.units || []) {
      for (const item of u.items || []) {
        if (!conditionalItems.has(item)) {
          const type = conditionalItemType(item);
          if (type) conditionalItems.set(item, type);
        }
      }
    }
  }

  const stats = new Map(); // "characterId::item" -> { withCount, withSum, withoutCount, withoutSum, rarity }

  for (const p of participants) {
    for (const u of p.units || []) {
      const heldItems = new Set(u.items || []);
      for (const item of conditionalItems.keys()) {
        const key = `${u.characterId}::${item}`;
        let s = stats.get(key);
        if (!s) {
          s = { withCount: 0, withSum: 0, withoutCount: 0, withoutSum: 0, rarity: u.rarity };
          stats.set(key, s);
        }
        if (heldItems.has(item)) {
          s.withCount += 1;
          s.withSum += p.placement;
        } else {
          s.withoutCount += 1;
          s.withoutSum += p.placement;
        }
      }
    }
  }

  const results = [];
  for (const [key, s] of stats) {
    if (s.withCount < minGamesWith || s.withoutCount < minGamesWithout) continue;
    const [characterId, item] = key.split('::');
    const avgPlacementWith = s.withSum / s.withCount;
    const avgPlacementWithout = s.withoutSum / s.withoutCount;
    results.push({
      unit: prettifyId(characterId),
      rarity: s.rarity,
      item: prettifyId(item),
      itemType: conditionalItems.get(item),
      gamesWith: s.withCount,
      gamesWithout: s.withoutCount,
      avgPlacementWith: round(avgPlacementWith, 2),
      avgPlacementWithout: round(avgPlacementWithout, 2),
      placementDelta: round(avgPlacementWithout - avgPlacementWith, 2),
    });
  }

  return results.sort((a, b) => b.placementDelta - a.placementDelta);
}
