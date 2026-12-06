const RANKED_TFT_QUEUE_ID = 1100;

const COMPONENT_RE =
  /Component|_(BFSword|RecurveBow|NeedlesslyLargeRod|TearOfTheGoddess|ChainVest|NegatronCloak|GiantsBelt|SparringGloves|Spatula|FryingPan)$/i;

export const isComponent = (itemId) => COMPONENT_RE.test(itemId);
export const isEmblem = (itemId) => /emblem/i.test(itemId);
export const isArtifact = (itemId) => /artifact/i.test(itemId);

// Traits that only ever apply to one champion (Riot's "...UniqueTrait") say
// nothing about the team's synergies.
export const isSynergyTrait = (traitId) => !/uniquetrait/i.test(traitId);

// Some match payloads list each merge-copy of a starred-up unit as its own
// entry (a 3★ shows as tiers 3, 2 and 1), with items only on the top one.
// Collapse to one entry per unit so play rates and star levels aren't skewed.
function dedupeUnits(units) {
  const byId = new Map();
  for (const u of units) {
    const prev = byId.get(u.id);
    if (!prev || u.star > prev.star || (u.star === prev.star && u.items.length > prev.items.length)) {
      byId.set(u.id, u);
    }
  }
  return [...byId.values()];
}

// One record per board (participant) in a ranked match.
export function extractBoards(match) {
  const info = match.info;
  if (!info || info.queue_id !== RANKED_TFT_QUEUE_ID) return [];

  return (info.participants || []).map((p) => ({
    matchId: match.metadata?.match_id,
    gameVersion: info.game_version,
    setNumber: info.tft_set_number,
    datetime: info.game_datetime,
    placement: p.placement,
    level: p.level,
    augments: p.augments || [],
    units: dedupeUnits(
      (p.units || []).map((u) => ({
        id: u.character_id,
        star: u.tier,
        rarity: u.rarity,
        items: (u.itemNames || []).filter((it) => !isComponent(it)),
      }))
    ),
    traits: (p.traits || [])
      .filter((t) => t.tier_current > 0 && isSynergyTrait(t.name))
      .map((t) => ({ id: t.name, numUnits: t.num_units, tier: t.tier_current, style: t.style })),
  }));
}
