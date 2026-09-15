import { round } from '../utils.js';
import { prettifyId } from './classifyComps.js';
import { aggregateComps } from './aggregate.js';

// 5-cost units are itemized as a build-around almost every game they're
// played, emblem/artifact or not -- there's rarely a cheaper alternative
// build, so a placement delta here mostly just measures "did this player
// hit their 5-cost," not "did this item unlock something." That makes the
// signal much weaker than for 1-4 costs, where an Emblem/Artifact can be
// the difference between a unit being played at all. Excluded outright
// rather than shown with a caveat.
const MAX_CONDITIONAL_RARITY = 3;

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
export function computeItemSynergies(participants, { minGamesWith = 15, minGamesWithout = 20 } = {}) {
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

  const stats = new Map(); // "characterId::item" -> { withCount, withSum, withoutCount, withoutSum, rarity, withParticipants }

  for (const p of participants) {
    for (const u of p.units || []) {
      if ((u.rarity ?? 0) > MAX_CONDITIONAL_RARITY) continue;
      const heldItems = new Set(u.items || []);
      for (const item of conditionalItems.keys()) {
        const key = `${u.characterId}::${item}`;
        let s = stats.get(key);
        if (!s) {
          s = { withCount: 0, withSum: 0, withoutCount: 0, withoutSum: 0, rarity: u.rarity, withParticipants: [] };
          stats.set(key, s);
        }
        if (heldItems.has(item)) {
          s.withCount += 1;
          s.withSum += p.placement;
          s.withParticipants.push(p);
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

    // What board this pairing actually shows up on -- the single most-played
    // comp among the games that ran it, reusing the exact same classify +
    // aggregate machinery as the main tracker so a viewer glancing at this
    // page sees a real, familiar comp card rather than just a name.
    const topComp = mostPlayedComp(s.withParticipants);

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
      topComp,
    });
  }

  return results.sort((a, b) => b.placementDelta - a.placementDelta);
}

// Aggregates just this pairing's "with" games into comps (same classifier
// as the main tracker) and returns the most-played one, so a viewer can see
// what the rest of the board typically looks like -- not just the unit.
//
// A single (unit, item) pairing is usually a much smaller slice than a
// whole patch's data, so classifying by trait signature *and* carry (as the
// main tracker does) fragments it into many near-duplicate one-off boards --
// grouping by carry alone is coarser but far more representative at this
// sample size. `topTraitCount: 0` makes classifyParticipant name each
// participant by carry only; the display name is then rebuilt from the
// resulting group's own top traits, same shape the main tracker's frontend
// converges to after its own carry-based merge.
function mostPlayedComp(withParticipants) {
  const comps = aggregateComps(withParticipants, { topTraitCount: 0, topUnitsPerComp: 8, topItemsPerUnit: 3 });
  const [carryName, comp] = Object.entries(comps)[0] || [];
  if (!carryName) return null;

  const topTraits = (comp.traits || []).slice(0, 2).map((t) => t.id);
  const name = carryName !== 'Other' && topTraits.length ? `${topTraits.join(' + ')} (${carryName})` : carryName;

  return { name, ...comp };
}
