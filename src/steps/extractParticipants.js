// Riot's numeric queue ID for Ranked TFT (as opposed to Hyper Roll, Double
// Up, normals, etc.). Used to filter out non-ranked games that a player's
// recent match history might include.
const RANKED_TFT_QUEUE_ID = 1100;

// Some environments' match data lists every intermediate merge-copy of a
// unit as its own entry rather than one merged entry per board slot -- e.g.
// a 3-star unit shows up as three entries (tier 3, 2, 1 of the same
// characterId), with items only ever present on the highest-tier one.
// Left alone, this both overcounts how often a unit/item was played and
// drags its average star level toward 1. Collapse back down to one entry
// per unit, keeping the highest tier (tiebroken by item count).
function dedupeUnits(units) {
  const byId = new Map();
  for (const u of units) {
    const existing = byId.get(u.characterId);
    if (!existing || u.tier > existing.tier || (u.tier === existing.tier && u.items.length > existing.items.length)) {
      byId.set(u.characterId, u);
    }
  }
  return [...byId.values()];
}

// Step 4: pull each participant's units, traits, augments, and placement
// out of a raw match-v1 response.
//
// By default this extracts all 8 participants per match (not just the
// sampled apex-tier seed player) since match details already include
// everyone, and they're overwhelmingly other high-elo players too --
// this meaningfully increases sample size for comp stats. Set
// INCLUDE_ALL_PARTICIPANTS=false to restrict to only the seed players.
export function extractParticipants(match, { includeAllParticipants = true, seedPuuids = new Set() } = {}) {
  const info = match.info || {};
  if (info.queue_id !== undefined && info.queue_id !== RANKED_TFT_QUEUE_ID) {
    return [];
  }

  const gameVersion = info.game_version;
  const tftSetNumber = info.tft_set_number;
  const matchId = match.metadata?.match_id;

  return (info.participants || [])
    .filter((p) => includeAllParticipants || seedPuuids.has(p.puuid))
    .map((p) => ({
      matchId,
      gameVersion,
      tftSetNumber,
      puuid: p.puuid,
      placement: p.placement,
      level: p.level,
      units: dedupeUnits(
        (p.units || []).map((u) => ({
          characterId: u.character_id,
          tier: u.tier,
          rarity: u.rarity,
          items: u.itemNames || u.items || [],
        }))
      ),
      traits: (p.traits || []).map((t) => ({
        name: t.name,
        numUnits: t.num_units,
        tierCurrent: t.tier_current,
        style: t.style,
      })),
      augments: p.augments || [],
    }));
}
