import { round } from '../utils.js';
import { summarizeItemization } from './items.js';

export const AVG_PLACEMENT = 4.5;

// Pulls a small sample's average toward a prior, so 6 lucky games don't
// outrank 200 solid ones.
export function shrink(sum, n, prior, k) {
  return (sum + prior * k) / (n + k);
}

const TIERS = [
  ['S', 4.0],
  ['A', 4.25],
  ['B', 4.5],
  ['C', 4.75],
];
function tierFor(adjustedAvg) {
  for (const [label, max] of TIERS) if (adjustedAvg <= max) return label;
  return 'D';
}

function placementStats(boards) {
  const n = boards.length;
  const sum = boards.reduce((s, b) => s + b.placement, 0);
  return {
    games: n,
    placementSum: sum,
    avgPlacement: n ? sum / n : null,
    top4Rate: n ? boards.filter((b) => b.placement <= 4).length / n : null,
    winRate: n ? boards.filter((b) => b.placement === 1).length / n : null,
  };
}

function summarizeUnits(boards, costOf) {
  const stats = new Map();
  for (const b of boards) {
    for (const u of b.units) {
      let s = stats.get(u.id);
      if (!s) stats.set(u.id, (s = { count: 0, starSum: 0, itemSum: 0 }));
      s.count += 1;
      s.starSum += u.star;
      s.itemSum += u.items.length;
    }
  }
  return [...stats.entries()].map(([id, s]) => ({
    id,
    cost: costOf(id),
    playRate: s.count / boards.length,
    avgStar: s.starSum / s.count,
    avgItems: s.itemSum / s.count,
  }));
}

function summarizeTraits(boards) {
  const stats = new Map();
  for (const b of boards) {
    for (const t of b.traits) {
      let s = stats.get(t.id);
      if (!s) stats.set(t.id, (s = { count: 0, byTier: new Map() }));
      s.count += 1;
      const key = `${t.tier}|${t.style}`;
      s.byTier.set(key, (s.byTier.get(key) || 0) + 1);
    }
  }
  return [...stats.entries()]
    .map(([id, s]) => {
      const [modeKey] = [...s.byTier.entries()].sort((a, b) => b[1] - a[1])[0];
      const [tier, style] = modeKey.split('|').map(Number);
      return { id, rate: s.count / boards.length, tier, style };
    })
    .filter((t) => t.rate >= 0.5)
    .sort((a, b) => b.style - a.style || b.tier - a.tier || b.rate - a.rate);
}

export function summarizeComp(boards, { totalBoards, costOf }) {
  const placement = placementStats(boards);
  const units = summarizeUnits(boards, costOf);
  const traits = summarizeTraits(boards);

  const core = units
    .filter((u) => u.playRate >= 0.35)
    .sort((a, b) => b.playRate - a.playRate)
    .slice(0, 10);

  // Units that usually hold a full item set are the comp's carries/tanks
  // worth showing builds for.
  const carries = units
    .filter((u) => u.playRate >= 0.4 && u.avgItems >= 1.6)
    .sort((a, b) => b.avgItems * b.playRate - a.avgItems * a.playRate)
    .slice(0, 3);
  const mainCarry = carries[0] || core[0];

  const tags = [];
  if (mainCarry && mainCarry.avgStar >= 2.5 && mainCarry.cost <= 3) tags.push('Reroll');
  const avgLevel = boards.reduce((s, b) => s + (b.level || 0), 0) / boards.length;
  if (!tags.includes('Reroll') && avgLevel >= 8.6) tags.push('Fast 9');

  const adjusted = shrink(placement.placementSum, placement.games, AVG_PLACEMENT, 20);

  return {
    games: placement.games,
    playRate: round(placement.games / totalBoards, 4),
    avgPlacement: round(placement.avgPlacement, 2),
    adjustedPlacement: round(adjusted, 3),
    top4Rate: round(placement.top4Rate, 4),
    winRate: round(placement.winRate, 4),
    avgLevel: round(avgLevel, 2),
    tier: tierFor(adjusted),
    tags,
    nameParts: {
      trait: traits[0]?.id || null,
      carries: carries.slice(0, 2).map((c) => c.id),
      fallbackUnit: mainCarry?.id || null,
    },
    traits: traits.map((t) => ({ ...t, rate: round(t.rate, 3) })),
    units: core
      .map((u) => ({
        id: u.id,
        cost: u.cost,
        playRate: round(u.playRate, 3),
        avgStar: round(u.avgStar, 2),
        isCarry: carries.some((c) => c.id === u.id),
      }))
      .sort((a, b) => a.cost - b.cost || b.playRate - a.playRate),
    itemization: carries.map((c) => summarizeItemization(boards, c.id)).filter(Boolean),
  };
}
