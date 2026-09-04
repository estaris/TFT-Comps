// Riot's numeric queue ID for Ranked TFT (as opposed to Hyper Roll, Double
// Up, normals, etc.). Used to filter out non-ranked games that a player's
// recent match history might include.
const RANKED_TFT_QUEUE_ID = 1100;

// Step 4: pull each participant's units, traits, augments, and placement
// out of a raw match-v1 response.
//
// By default this extracts all 8 participants per match (not just the
// sampled Challenger seed player) since match details already include
// everyone, and they're overwhelmingly other high-elo players too --
// this meaningfully increases sample size for comp stats. Set
// INCLUDE_ALL_PARTICIPANTS=false to restrict to only the seed players.
export function extractParticipants(match, { includeAllParticipants = true, seedPuuids = new Set() } = {}) {
  const info = match.info || {};
  if (info.queue_id !== undefined && info.queue_id !== RANKED_TFT_QUEUE_ID) {
    return [];
  }

  const gameVersion = info.game_version;
  const matchId = match.metadata?.match_id;

  return (info.participants || [])
    .filter((p) => includeAllParticipants || seedPuuids.has(p.puuid))
    .map((p) => ({
      matchId,
      gameVersion,
      puuid: p.puuid,
      placement: p.placement,
      units: (p.units || []).map((u) => ({
        characterId: u.character_id,
        tier: u.tier,
        rarity: u.rarity,
        items: u.itemNames || u.items || [],
      })),
      traits: (p.traits || []).map((t) => ({
        name: t.name,
        numUnits: t.num_units,
        tierCurrent: t.tier_current,
        style: t.style,
      })),
      augments: p.augments || [],
    }));
}
