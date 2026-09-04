// Step 6 (patch filter): determine the "current patch" as the modal
// game_version among the participants pulled, then keep only those.
//
// This is fully automatic (no hardcoded patch string to maintain) and
// robust to a run spanning a patch boundary, where a handful of matches
// from the previous patch would otherwise skew the comp stats.
export function filterToCurrentPatch(participants) {
  const counts = new Map();
  for (const p of participants) {
    counts.set(p.gameVersion, (counts.get(p.gameVersion) || 0) + 1);
  }

  let currentPatch = null;
  let max = -1;
  for (const [version, count] of counts) {
    if (count > max) {
      max = count;
      currentPatch = version;
    }
  }

  return {
    currentPatch,
    filtered: participants.filter((p) => p.gameVersion === currentPatch),
    versionCounts: Object.fromEntries(counts),
  };
}
