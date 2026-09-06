import type { CreditCard, EarnRate } from '../types';

export function fmtMoney(n: number): string {
  const rounded = Math.round(n);
  return rounded < 0 ? `-$${Math.abs(rounded).toLocaleString('en-US')}` : `$${rounded.toLocaleString('en-US')}`;
}

export function fmtPct(n: number): string {
  return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}%`;
}

/** Convert a raw earn rate into a comparable cash-back-equivalent percent. */
export function effectiveRate(rate: number, card: Pick<CreditCard, 'payoutType' | 'pointValueCents'>): number {
  if (card.payoutType === 'cash') return rate;
  return rate * card.pointValueCents;
}

/** Short display string for a category's earn rate, e.g. "6% cash back" or "3x points (~6.2% back)". */
export function describeRate(entry: EarnRate, card: Pick<CreditCard, 'payoutType' | 'pointValueCents'>): string {
  const eff = effectiveRate(entry.rate, card);
  if (card.payoutType === 'cash') return `${fmtPct(entry.rate)} cash back`;
  return `${entry.rate}x points (~${fmtPct(eff)} back)`;
}

export function welcomeOfferSummary(card: CreditCard): string {
  const { welcomeOffer: w } = card;
  if (w.amount === 0) return `First-year cash back match (est. ${fmtMoney(w.estValue)} value)`;
  const unit = w.type === 'points' ? 'points' : 'cash';
  const amountStr = w.type === 'points' ? `${w.amount.toLocaleString()} points` : fmtMoney(w.amount);
  return `${amountStr}${unit === 'points' ? ` (~${fmtMoney(w.estValue)})` : ''} after $${w.spendRequirement.toLocaleString()} spend in ${w.months} mo`;
}
