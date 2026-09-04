// Step 5: classify each participant into a comp name derived entirely from
// their own board -- no hand-maintained archetype list required.
//
// The name combines their top active trait(s) (highest tier, tiebroken by
// unit count) with their "carry" unit (highest star level, tiebroken by
// item count then cost). This adapts automatically every patch/set since
// it reads whatever traits/units are actually on the board, at the cost of
// producing more, finer-grained buckets than a curated archetype list would
// (e.g. "Sniper + Edgelord (Jinx)" and "Sniper + Edgelord (Caitlyn)" stay
// separate rather than both rolling up into one named comp).

// Riot's convention for a trait that only ever applies to one specific
// champion (always active while they're on the board, e.g. "...UniqueTrait").
// These don't represent a shared team synergy, so they're excluded from the
// trait signature -- otherwise most boards would get tagged with whichever
// single-champion trait they happen to include.
export function isSynergyTrait(name) {
  return !/uniquetrait/i.test(name);
}

// Best-effort cosmetic cleanup of Riot's internal trait/unit IDs into
// something readable, e.g. "DA_18_Riftbeast" -> "Riftbeast",
// "DA_18_MasterYi_AD" -> "Master Yi". IDs vary by set/prefix, so this is a
// heuristic, not exhaustive -- if a new set's IDs don't clean up well, adjust
// the patterns here rather than the callers.
export function prettifyId(id) {
  if (!id) return id;
  let s = id;
  s = s.replace(/_(AD|AP|AR|Base|Small)$/i, ''); // cosmetic/ability variant of the same unit
  s = s.replace(/^[A-Z0-9]{1,5}_/, ''); // leading set-code, e.g. "DA_", "TFT9_"
  s = s.replace(/(^|_)\d+(?=_|$)/g, '$1').replace(/^_+|_+$/g, ''); // standalone numeric segments
  s = s.replace(/(\D)\d+$/, '$1'); // trailing digits glued onto a word, e.g. "Draven18"

  // Emblems/artifacts: the raw id prefixes the category ("EmblemBrawler",
  // "Artifact_Dawncore"), but the real display name puts the trait name
  // first and drops "Emblem" as a suffix instead ("Brawler Emblem"), and
  // drops "Artifact" from the name entirely ("Dawncore", not "Artifact
  // Dawncore"). Handle both before the generic word-splitting below, which
  // would otherwise keep the raw id's word order verbatim.
  const emblemMatch = s.match(/^_?Emblem_?(.+)$/i);
  if (emblemMatch) return `${prettifyId(emblemMatch[1])} Emblem`;
  s = s.replace(/^_?(Item_)?Artifact_?/i, ''); // some raw ids double-prefix as "Item_Artifact_..."

  const words = s
    .split('_')
    .filter(Boolean)
    .flatMap((seg) => seg.match(/[A-Z]?[a-z]+|[A-Z]+/g) || [seg]);
  return words.length ? words.join(' ') : id;
}

// Picks the unit the board was built around: highest star level, tiebroken
// by item count then cost (rarity). There's no damage data available from
// this API to identify the actual carry, so this is a proxy.
function pickCarry(units) {
  if (!units || units.length === 0) return null;
  return [...units].sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    const itemDiff = (b.items?.length || 0) - (a.items?.length || 0);
    if (itemDiff !== 0) return itemDiff;
    return (b.rarity || 0) - (a.rarity || 0);
  })[0];
}

// Classifies one participant into a comp name, e.g. "Sniper + Edgelord
// (Jinx)". `topTraitCount` controls how many of the participant's top
// active traits are folded into the name (default 2).
export function classifyParticipant(participant, { topTraitCount = 2 } = {}) {
  const activeTraits = (participant.traits || [])
    .filter((t) => t.tierCurrent > 0 && isSynergyTrait(t.name))
    .sort((a, b) => b.tierCurrent - a.tierCurrent || b.numUnits - a.numUnits);

  const traitPart = activeTraits
    .slice(0, topTraitCount)
    .map((t) => prettifyId(t.name))
    .join(' + ');

  const carry = pickCarry(participant.units);
  const carryPart = carry ? prettifyId(carry.characterId) : null;

  if (traitPart && carryPart) return `${traitPart} (${carryPart})`;
  return traitPart || carryPart || 'Other';
}

// Classifies one participant's leveling pattern -- the standard TFT
// vocabulary for "what economy plan got you this board": 1-Cost Reroll,
// 2-Cost Reroll, 3-Cost Reroll, Fast 8, or Fast 9.
//
// This counts *carries* at each cost tier directly -- a unit at 2+ stars,
// standing in for "itemized and built around" since match-v1 has no damage
// data to identify a carry outright -- rather than picking one single
// "the" carry for the whole board first. A board can have several real
// carries (e.g. a Fast 8 board commonly 2-stars more than one 4-cost, and
// a 1-cost reroll board's whole point is multiple 3-starred 1-costs), and
// gating on just one, as an earlier version of this did, misreads those:
// a board with several invested 1-cost carries alongside a single 2-cost
// pickup is a 1-Cost Reroll, not a Fast 8, even though the 2-cost
// individually out-items each 1-cost.
//
// Reroll tiers: 3-starring *multiple* 1-cost or 2-cost units is a
// deliberate, costly investment that doesn't happen by accident (2+
// required); a single 3-starred 3-cost carry already implies a dedicated
// rolldown on its own.
// Fast 8 vs. Fast 9: gated on 5-cost carries specifically, and requires
// *multiple* -- a single 5-cost splash pick (e.g. a 1-off 3-item scam)
// alongside an otherwise 4-cost-carry board doesn't make it a Fast 9. Only
// when the board actually carries more than one 5-cost does it read as one.
export function classifyLevelingPattern(participant) {
  const units = participant.units || [];
  const carriesAt = (rarity) => units.filter((u) => (u.rarity ?? 0) === rarity && u.tier >= 2);

  if (carriesAt(0).filter((u) => u.tier === 3).length >= 2) return 'reroll1';
  if (carriesAt(1).filter((u) => u.tier === 3).length >= 2) return 'reroll2';
  if (carriesAt(2).some((u) => u.tier === 3)) return 'reroll3';

  return carriesAt(4).length >= 2 ? 'fast9' : 'fast8';
}
