// Spend categories that double as the site's primary navigation ("Find"
// chips). `top` is not a spend bucket — it's the blended, no-think pick.
export type SpendCategory =
  | 'restaurants'
  | 'groceries'
  | 'gas'
  | 'transit'
  | 'hotels'
  | 'airlines'
  | 'fitness';

export type Chip = SpendCategory | 'top';

export const SPEND_CATEGORIES: SpendCategory[] = [
  'restaurants',
  'groceries',
  'gas',
  'transit',
  'hotels',
  'airlines',
  'fitness',
];

export const CATEGORY_LABEL: Record<SpendCategory, string> = {
  restaurants: 'Restaurants',
  groceries: 'Groceries',
  gas: 'Gas',
  transit: 'Transit',
  hotels: 'Hotels',
  airlines: 'Airlines',
  fitness: 'Fitness clubs',
};

// Default annual spend assumed for each category until the visitor edits it.
export const DEFAULT_ANNUAL_SPEND: Record<SpendCategory, number> = {
  restaurants: 4800,
  groceries: 6000,
  gas: 2400,
  transit: 1800,
  hotels: 2000,
  airlines: 1500,
  fitness: 1200,
};

export type RecommendedCredit = 'fair' | 'good' | 'excellent';
export type PayoutType = 'cash' | 'points';

export interface EarnRate {
  /** Percent (payoutType 'cash') or points/miles per $1 (payoutType 'points'). */
  rate: number;
  /** Caveat shown to the visitor, e.g. "U.S. supermarkets only; excludes Walmart/Target; $6k/yr then 1%". */
  capNote?: string;
  /** Category rotates quarterly and needs manual activation. */
  rotating?: boolean;
  /** Only the cardholder's single top-spend category each cycle actually earns this rate. */
  choice?: boolean;
}

export type EarnRates = Record<SpendCategory | 'other', EarnRate>;

export interface WelcomeOffer {
  amount: number;
  spendRequirement: number;
  months: number;
  type: 'cash' | 'points';
  /** Pre-computed dollar value of the offer (points valued at the card's pointValueCents). */
  estValue: number;
}

export interface IntroApr {
  purchases?: string;
  transfers?: string;
}

/** CSS gradient card face — illustrative art, not scraped issuer imagery. */
export interface CardArtStyle {
  from: string;
  to: string;
  fg: string;
}

export interface CreditCard {
  id: string;
  slug: string;
  name: string;
  issuer: string;
  network: 'Visa' | 'Mastercard' | 'Amex' | 'Discover';
  art: CardArtStyle;
  annualFee: number;
  welcomeOffer: WelcomeOffer;
  recommendedCredit: RecommendedCredit;
  payoutType: PayoutType;
  /** Cents per point/mile at a realistic (not maximalist) redemption. 1.0 for cash-back cards. */
  pointValueCents: number;
  earnRates: EarnRates;
  foreignTransactionFee: boolean;
  introApr?: IntroApr;
  pros: string[];
  cons: string[];
  /** Which Find chips this card is eligible to appear under. */
  categories: Chip[];
  /** Editor's manual 1-5 rating — a qualitative check alongside the computed match score. */
  editorialScore: number;
  blurb: string;
}
