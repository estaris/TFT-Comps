import type { Chip, CreditCard, EarnRate, SpendCategory } from '../types';
import { DEFAULT_ANNUAL_SPEND, SPEND_CATEGORIES } from '../types';
import { effectiveRate } from './format';

// ---------------------------------------------------------------------------
// Real scorer, mocked data. Weights (of the active category, per the product
// brief):
//   45% category earn rate      — the rate that actually matters right now
//   20% annual fee drag         — how much of that category's earnings the fee eats
//   15% friction penalty        — rotating/choice/hard-cap hassle
//   10% breadth                 — is this card useful outside this one category
//   10% welcome offer           — amortized into year-1 value
// Each component is min-max normalized across the candidate pool so the
// score reflects "best of these cards", not an arbitrary absolute scale.
// ---------------------------------------------------------------------------

export interface ScoredCard {
  card: CreditCard;
  rateEntry: EarnRate;
  effectivePct: number;
  categoryValue: number; // $ earned/yr from this category alone at the assumed spend
  year1Value: number; // categoryValue + welcome offer - annual fee
  feeScore: number;
  frictionScore: number;
  breadthScore: number;
  matchScore: number; // 0-100 blended score, this pool only
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function normalize(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max - min < 1e-9) return values.map(() => (max > 0 ? 100 : 0));
  return values.map((v) => ((v - min) / (max - min)) * 100);
}

function frictionScoreFor(entry: EarnRate): number {
  let score = 100;
  if (entry.rotating) score -= 40;
  else if (entry.choice) score -= 20;
  else if (entry.capNote) score -= 10;
  return clamp(score, 0, 100);
}

function rateFor(card: CreditCard, category: SpendCategory): EarnRate {
  return card.earnRates[category] ?? card.earnRates.other;
}

/** Blended default spend used for the "Top cards" (no single-category) view. */
export const TOP_BLEND_SPEND: Record<'restaurants' | 'groceries' | 'gas' | 'other', number> = {
  restaurants: 4800,
  groceries: 6000,
  gas: 2400,
  other: 6000,
};

const BREADTH_CATEGORIES_FOR_TOP: SpendCategory[] = ['hotels', 'airlines', 'transit', 'fitness'];

interface RawRow {
  card: CreditCard;
  rateEntry: EarnRate;
  effectivePct: number;
  categoryValue: number;
  feeScore: number;
  frictionScore: number;
  breadthEffPct: number;
  welcomeValue: number;
}

function finalize(rows: RawRow[]): ScoredCard[] {
  const catNorm = normalize(rows.map((r) => r.effectivePct));
  const breadthNorm = normalize(rows.map((r) => r.breadthEffPct));
  const welcomeNorm = normalize(rows.map((r) => r.welcomeValue));

  return rows
    .map((r, i) => {
      const matchScore = Math.round(catNorm[i] * 0.45 + r.feeScore * 0.2 + r.frictionScore * 0.15 + breadthNorm[i] * 0.1 + welcomeNorm[i] * 0.1);
      const year1Value = r.categoryValue + r.welcomeValue - r.card.annualFee;
      return {
        card: r.card,
        rateEntry: r.rateEntry,
        effectivePct: r.effectivePct,
        categoryValue: r.categoryValue,
        year1Value,
        feeScore: r.feeScore,
        frictionScore: r.frictionScore,
        breadthScore: breadthNorm[i],
        matchScore,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

/** Score & rank a pool of cards for a single spend category. */
export function scoreForCategory(cards: CreditCard[], category: SpendCategory, annualSpend: number = DEFAULT_ANNUAL_SPEND[category]): ScoredCard[] {
  const otherCategories = SPEND_CATEGORIES.filter((c) => c !== category);
  const rows: RawRow[] = cards.map((card) => {
    const rateEntry = rateFor(card, category);
    const effectivePct = effectiveRate(rateEntry.rate, card);
    const categoryValue = (annualSpend * effectivePct) / 100;
    const feeDragRatio = clamp(card.annualFee / Math.max(categoryValue, 1), 0, 1);
    const feeScore = (1 - feeDragRatio) * 100;
    const frictionScore = frictionScoreFor(rateEntry);
    const breadthEffPct = otherCategories.reduce((sum, c) => sum + effectiveRate(rateFor(card, c).rate, card), 0) / otherCategories.length;
    return { card, rateEntry, effectivePct, categoryValue, feeScore, frictionScore, breadthEffPct, welcomeValue: card.welcomeOffer.estValue };
  });
  return finalize(rows);
}

/** Score & rank a pool of cards for the blended "Top cards" view. */
export function scoreForTop(cards: CreditCard[]): ScoredCard[] {
  const spend = TOP_BLEND_SPEND;
  const totalSpend = spend.restaurants + spend.groceries + spend.gas + spend.other;
  const rows: RawRow[] = cards.map((card) => {
    const buckets: { key: 'restaurants' | 'groceries' | 'gas' | 'other'; entry: EarnRate }[] = [
      { key: 'restaurants', entry: rateFor(card, 'restaurants') },
      { key: 'groceries', entry: rateFor(card, 'groceries') },
      { key: 'gas', entry: rateFor(card, 'gas') },
      { key: 'other', entry: card.earnRates.other },
    ];
    const categoryValue = buckets.reduce((sum, b) => sum + (spend[b.key] * effectiveRate(b.entry.rate, card)) / 100, 0);
    const effectivePct = (categoryValue / totalSpend) * 100;
    const feeDragRatio = clamp(card.annualFee / Math.max(categoryValue, 1), 0, 1);
    const feeScore = (1 - feeDragRatio) * 100;
    const frictionScore = buckets.reduce((sum, b) => sum + frictionScoreFor(b.entry), 0) / buckets.length;
    const breadthEffPct = BREADTH_CATEGORIES_FOR_TOP.reduce((sum, c) => sum + effectiveRate(rateFor(card, c).rate, card), 0) / BREADTH_CATEGORIES_FOR_TOP.length;
    // Representative rate entry for display purposes: whichever everyday bucket is strongest.
    const rateEntry = buckets.reduce((best, b) => (effectiveRate(b.entry.rate, card) > effectiveRate(best.entry.rate, card) ? b : best)).entry;
    return { card, rateEntry, effectivePct, categoryValue, feeScore, frictionScore, breadthEffPct, welcomeValue: card.welcomeOffer.estValue };
  });
  return finalize(rows);
}

export function cardsForChip(cards: CreditCard[], chip: Chip): CreditCard[] {
  return cards.filter((c) => c.categories.includes(chip));
}

export type SortMode = 'match' | 'rate' | 'fee' | 'welcome';

export function applySort(rows: ScoredCard[], sort: SortMode): ScoredCard[] {
  const copy = [...rows];
  switch (sort) {
    case 'rate':
      return copy.sort((a, b) => b.effectivePct - a.effectivePct);
    case 'fee':
      return copy.sort((a, b) => a.card.annualFee - b.card.annualFee);
    case 'welcome':
      return copy.sort((a, b) => b.card.welcomeOffer.estValue - a.card.welcomeOffer.estValue);
    default:
      return copy.sort((a, b) => b.matchScore - a.matchScore);
  }
}

export interface ResultFilters {
  payout: 'cash' | 'points' | 'either';
  fee: '0' | 'under100' | 'any';
  credit: 'fair' | 'good' | 'excellent' | 'any';
}

export const DEFAULT_FILTERS: ResultFilters = { payout: 'either', fee: 'any', credit: 'any' };

const CREDIT_ORDER = { fair: 0, good: 1, excellent: 2 } as const;

export function applyFilters(rows: ScoredCard[], filters: ResultFilters): ScoredCard[] {
  return rows.filter((r) => {
    if (filters.payout !== 'either' && r.card.payoutType !== filters.payout) return false;
    if (filters.fee === '0' && r.card.annualFee !== 0) return false;
    if (filters.fee === 'under100' && r.card.annualFee >= 100) return false;
    if (filters.credit !== 'any' && CREDIT_ORDER[r.card.recommendedCredit] > CREDIT_ORDER[filters.credit]) return false;
    return true;
  });
}
