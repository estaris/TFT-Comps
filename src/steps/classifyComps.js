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

// Picks the unit a Fast 8/9 read is built around: prefer the most-itemized
// 4-5 cost unit on the board (a support tank that outsells the actual
// carry in star level shouldn't outrank it here) rather than reusing
// pickCarry's "highest star level" read, which the reroll checks below
// already cover for low-cost boards.
function primaryCarry(units) {
  const highCost = units.filter((u) => (u.rarity ?? 0) >= 3);
  const pool = highCost.length ? highCost : units;
  return [...pool].sort((a, b) => {
    const itemDiff = (b.items?.length || 0) - (a.items?.length || 0);
    if (itemDiff !== 0) return itemDiff;
    if (b.tier !== a.tier) return b.tier - a.tier;
    return (b.rarity ?? 0) - (a.rarity ?? 0);
  })[0];
}

// Classifies one participant's leveling pattern -- the standard TFT
// vocabulary for "what economy plan got you this board": 1-Cost Reroll,
// 2-Cost Reroll, 3-Cost Reroll, Fast 8, or Fast 9.
//
// Reroll comps are read off the board's *actual* carry (pickCarry, the same
// read used for the comp's name) rather than just scanning for any
// 3-starred cheap unit: a board built around a 4-cost carry commonly also
// 3-stars a couple of cheap filler units along the way (they're plentiful
// and get swept up in normal leveling, especially alongside a trait that
// wants several of them), which would false-positive as a "reroll" if that
// alone were the signal. Gating on the carry itself being at that cost
// tier ties the tag back to what the board is actually built around.
// Within that: 3-starring *multiple* 1-cost or 2-cost units is still
// required, since a single one can happen organically off a big natural
// pool, while even a single 3-starred 3-cost carry already implies a
// dedicated rolldown.
//
// Anything else is read by the cost of the board's primary (highest-cost,
// most-itemized) carry: a 4-cost carry reads as Fast 8, a 5-cost carry as
// Fast 9 -- the standard levels needed to reliably see each.
export function classifyLevelingPattern(participant) {
  const units = participant.units || [];
  const carry = pickCarry(units);
  const count3StarAt = (rarity) => units.filter((u) => (u.rarity ?? 0) === rarity && u.tier === 3).length;

  if (carry?.tier === 3) {
    if (carry.rarity === 0 && count3StarAt(0) >= 2) return 'reroll1';
    if (carry.rarity === 1 && count3StarAt(1) >= 2) return 'reroll2';
    if (carry.rarity === 2) return 'reroll3';
  }

  const fastCarry = primaryCarry(units);
  return (fastCarry?.rarity ?? 0) >= 4 ? 'fast9' : 'fast8';
}
