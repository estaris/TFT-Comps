import { round } from '../utils.js';
import { isArtifact, isEmblem } from './extract.js';

// A "conditional line" is a comp you go for when you're handed a specific
// emblem or artifact. For every comp × item pair this compares how the comp
// places with vs. without the item, and which unit usually holds it.

const MIN_LINE_GAMES = 6;
const MIN_WITHOUT_GAMES = 5;
const MAX_CONDITION_RATE = 0.85; // above this it's just how the comp is played
const SHRINK_K = 8;
const MIN_LIFT = 0.3;
const MAX_ADJUSTED_PLACEMENT = 4.3;
const UNIT_SHIFT = 0.25;

function conditionsFor(board) {
  const out = new Set();
  for (const u of board.units) {
    for (const it of u.items) {
      if (isEmblem(it)) out.add(`emblem|${it}`);
      else if (isArtifact(it)) out.add(`artifact|${it}`);
    }
  }
  return out;
}

function topHolder(boards, itemId) {
  const counts = new Map();
  for (const b of boards) {
    for (const u of b.units) if (u.items.includes(itemId)) counts.set(u.id, (counts.get(u.id) || 0) + 1);
  }
  const [id, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  return id ? { id, share: round(count / boards.length, 3) } : null;
}

function unitRates(boards) {
  const counts = new Map();
  for (const b of boards) for (const u of b.units) counts.set(u.id, (counts.get(u.id) || 0) + 1);
  return new Map([...counts].map(([id, c]) => [id, c / boards.length]));
}

// Final boards of players who busted early are small and unfinished, so they
// "lack" every condition and drag the without-average down. Comparing only
// boards that reached the comp's full-strength level (what its top-4 finishes
// usually reach, capped at 8) keeps lines from just measuring survival.
function fullStrengthBoards(boards) {
  const levels = new Map();
  for (const b of boards) if (b.placement <= 4) levels.set(b.level, (levels.get(b.level) || 0) + 1);
  const modal = [...levels.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 8;
  const minLevel = Math.min(8, modal);
  return boards.filter((b) => b.level >= minLevel);
}

export function findConditionalLines(comps) {
  const lines = [];

  for (const comp of comps) {
    const boards = fullStrengthBoards(comp.boards);
    const n = boards.length;
    if (!n) continue;
    const total = boards.reduce((s, b) => s + b.placement, 0);
    const baseline = total / n;

    const byCondition = new Map();
    for (const b of boards) {
      for (const key of conditionsFor(b)) {
        if (!byCondition.has(key)) byCondition.set(key, []);
        byCondition.get(key).push(b);
      }
    }

    for (const [key, hit] of byCondition) {
      const k = hit.length;
      if (k < MIN_LINE_GAMES || n - k < MIN_WITHOUT_GAMES || k / n > MAX_CONDITION_RATE) continue;

      const sum = hit.reduce((s, b) => s + b.placement, 0);
      const without = (total - sum) / (n - k);
      const adjusted = (sum + baseline * SHRINK_K) / (k + SHRINK_K);
      const lift = without - adjusted;
      if (lift < MIN_LIFT || adjusted > MAX_ADJUSTED_PLACEMENT) continue;

      const hitSet = new Set(hit);
      const rest = boards.filter((b) => !hitSet.has(b));
      const withRates = unitRates(hit);
      const restRates = unitRates(rest);
      const shifts = [...new Set([...withRates.keys(), ...restRates.keys()])].map((id) => ({
        id,
        shift: (withRates.get(id) || 0) - (restRates.get(id) || 0),
      }));

      const [type, id] = key.split('|');
      lines.push({
        compId: comp.id,
        type,
        id,
        holder: topHolder(hit, id),
        games: k,
        rate: round(k / n, 3),
        avgWith: round(sum / k, 2),
        avgWithout: round(without, 2),
        compAvg: round(baseline, 2),
        top4With: round(hit.filter((b) => b.placement <= 4).length / k, 3),
        lift: round(lift, 2),
        adds: shifts.filter((s) => s.shift >= UNIT_SHIFT && s.id !== id).sort((a, b) => b.shift - a.shift).slice(0, 3).map((s) => s.id),
        drops: shifts.filter((s) => s.shift <= -UNIT_SHIFT).sort((a, b) => a.shift - b.shift).slice(0, 3).map((s) => s.id),
      });
    }
  }

  return lines.sort((a, b) => b.lift - a.lift);
}
