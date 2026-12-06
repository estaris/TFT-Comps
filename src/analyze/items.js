import { round } from '../utils.js';

const MIN_HOLDER_GAMES = 5;

function shrink(sum, n, prior, k) {
  return (sum + prior * k) / (n + k);
}

// Item stats for one unit within one comp: how often each item is built on
// it, how the board places when it is vs. isn't, and which full 3-item
// builds are most common and best performing.
export function summarizeItemization(boards, unitId) {
  const holders = [];
  for (const b of boards) {
    const u = b.units.find((x) => x.id === unitId);
    if (u) holders.push({ placement: b.placement, items: u.items });
  }
  const n = holders.length;
  if (n < MIN_HOLDER_GAMES) return null;

  const total = holders.reduce((s, h) => s + h.placement, 0);
  const unitAvg = total / n;

  const itemStats = new Map();
  const builds = new Map();
  for (const h of holders) {
    for (const id of new Set(h.items)) {
      let s = itemStats.get(id);
      if (!s) itemStats.set(id, (s = { count: 0, sum: 0 }));
      s.count += 1;
      s.sum += h.placement;
    }
    if (h.items.length === 3) {
      const sorted = [...h.items].sort();
      const key = sorted.join('|');
      let s = builds.get(key);
      if (!s) builds.set(key, (s = { items: sorted, count: 0, sum: 0 }));
      s.count += 1;
      s.sum += h.placement;
    }
  }

  const items = [...itemStats.entries()]
    .map(([id, s]) => {
      const without = n > s.count ? (total - s.sum) / (n - s.count) : unitAvg;
      return {
        id,
        rate: round(s.count / n, 3),
        games: s.count,
        avgPlacement: round(s.sum / s.count, 2),
        delta: round(shrink(s.sum, s.count, unitAvg, 6) - without, 2),
      };
    })
    .filter((it) => it.rate >= 0.08)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 8);

  const buildList = [...builds.values()].map((b) => ({
    items: b.items,
    games: b.count,
    share: round(b.count / n, 3),
    avgPlacement: round(b.sum / b.count, 2),
    score: shrink(b.sum, b.count, unitAvg, 5),
  }));
  const strip = ({ score, ...rest }) => rest;

  const core = [...buildList].sort((a, b) => b.games - a.games)[0];
  const minBestGames = Math.max(4, Math.ceil(0.05 * n));
  const best = buildList.filter((b) => b.games >= minBestGames).sort((a, b) => a.score - b.score)[0];

  return {
    unitId,
    games: n,
    avgPlacement: round(unitAvg, 2),
    coreBuild: core && core.games >= 3 && core.share >= 0.05 ? strip(core) : null,
    bestBuild: best ? strip(best) : null,
    items,
  };
}
