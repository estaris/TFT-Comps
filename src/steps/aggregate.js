import { round } from '../utils.js';
import { classifyParticipant } from './classifyComps.js';

// Step 6: group participants by comp and compute avg placement, top-4 rate,
// and play count.
export function aggregateComps(participants, archetypes, minScore) {
  const groups = new Map();

  for (const p of participants) {
    const comp = classifyParticipant(p, archetypes, minScore);
    if (!groups.has(comp)) groups.set(comp, []);
    groups.get(comp).push(p.placement);
  }

  const result = {};
  for (const [comp, placements] of groups) {
    const playCount = placements.length;
    const avgPlacement = placements.reduce((sum, pl) => sum + pl, 0) / playCount;
    const top4Count = placements.filter((pl) => pl <= 4).length;

    result[comp] = {
      playCount,
      avgPlacement: round(avgPlacement, 2),
      top4Rate: round(top4Count / playCount, 4),
    };
  }

  // Sort by play count descending so the most common comps lead the output.
  return Object.fromEntries(
    Object.entries(result).sort(([, a], [, b]) => b.playCount - a.playCount)
  );
}
