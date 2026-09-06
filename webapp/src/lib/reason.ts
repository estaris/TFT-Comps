import type { Chip, SpendCategory } from '../types';
import { CATEGORY_LABEL, SPEND_CATEGORIES } from '../types';
import { describeRate, effectiveRate, fmtPct } from './format';
import type { ScoredCard } from './scoring';

/** Rank-tiered "best for X" badge — only the top result gets the superlative. */
export function bestForLabel(rank: number, chip: Chip): string {
  const label = chip === 'top' ? 'everyday spending' : CATEGORY_LABEL[chip as SpendCategory].toLowerCase();
  if (rank === 0) return `Best for ${label}`;
  if (rank <= 2) return `Great for ${label}`;
  return `Also good for ${label}`;
}

/** One-sentence explanation: the primary rate, plus any other categories the card genuinely excels at. */
export function reasonFor(scored: ScoredCard, activeChip: Chip): string {
  const { card, rateEntry } = scored;
  const primary = card.payoutType === 'cash' ? `${fmtPct(rateEntry.rate)} back${activeChip !== 'top' ? ` at ${CATEGORY_LABEL[activeChip as SpendCategory].toLowerCase()}` : ' on everyday spend'}` : describeRate(rateEntry, card);

  const others = SPEND_CATEGORIES.filter((c) => c !== activeChip)
    .map((c) => ({ cat: c, eff: effectiveRate((card.earnRates[c] ?? card.earnRates.other).rate, card) }))
    .filter((x) => x.eff >= 2.5 && x.eff > effectiveRate(card.earnRates.other.rate, card) + 0.5)
    .sort((a, b) => b.eff - a.eff)
    .slice(0, 2)
    .map((x) => CATEGORY_LABEL[x.cat].toLowerCase());

  if (others.length === 0) return `${capitalize(primary)}. ${card.blurb}`;
  if (others.length === 1) return `${capitalize(primary)}; also strong on ${others[0]}.`;
  return `${capitalize(primary)}; also strong on ${others[0]} and ${others[1]}.`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
