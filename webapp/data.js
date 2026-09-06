// ---------------------------------------------------------------------------
// Card database for the Credit Card Recommender.
//
// This is hand-curated reference data, not a live feed — issuers change
// bonuses, rates, and caps often. Treat every number here as an estimate to
// be double-checked against the issuer's current terms before applying.
// ---------------------------------------------------------------------------

// Estimated redemption value (cents per point/mile) used to convert a
// points/miles earn rate into a comparable "effective cash back %". These
// are the values most points-valuation sites converge on for a
// well-informed but not maximalist redemption (e.g. transferring to
// airline/hotel partners at reasonable rates, not just 1cpp cash-out).
const POINT_VALUES = {
  UR: 2.05, // Chase Ultimate Rewards
  MR: 2.0, // Amex Membership Rewards
  TY: 1.8, // Citi ThankYou Points
  C1: 1.85, // Capital One miles
  USB: 1.0, // US Bank points (conservative — statement-credit redemption)
};

// Categories a user can select for the "Category Spend" recommender.
const CATEGORIES = [
  { id: 'dining', label: 'Dining & Restaurants', icon: '🍽️' },
  { id: 'groceries', label: 'Groceries', icon: '🛒' },
  { id: 'travel', label: 'Travel', icon: '✈️' },
  { id: 'gas', label: 'Gas & EV Charging', icon: '⛽' },
  { id: 'streaming', label: 'Streaming', icon: '📺' },
  { id: 'drugstores', label: 'Drugstores', icon: '💊' },
  { id: 'onlineShopping', label: 'Online Shopping', icon: '🛍️' },
  { id: 'entertainment', label: 'Entertainment', icon: '🎬' },
  { id: 'everyday', label: 'Everything Else', icon: '💳' },
];

// Short blurb on each issuer's approval/bonus-eligibility rules, shown in
// the Churning tab so people don't burn an application on a card they're
// currently ineligible for.
const ISSUER_RULES = {
  Chase: '"5/24" rule: Chase generally won\'t approve you if you\'ve opened 5+ new cards (any issuer) in the last 24 months. Most Chase bonuses can only be earned once every 48 months on the same card.',
  'American Express': 'Amex welcome offers are typically "once per lifetime" per card — if you\'ve ever held that exact card, you likely won\'t qualify for its bonus again.',
  Citi: 'Most Citi bonuses are limited to once every 48 months per card, and Citi checks for existing/recent Citi accounts more broadly than it used to.',
  'Capital One': 'Generally once per lifetime per card, but Capital One is more tolerant of multiple recent applications than Chase or Amex.',
  Discover: 'No hard published rule, but Discover\'s Cashback Match is only for first-time cardholders.',
  'Wells Fargo': 'Typically once every 15-24 months per card.',
  'U.S. Bank': 'Typically once every 24 months per card.',
  'Bank of America': 'Subject to BoA\'s unpublished "2/3/4" application rule (roughly 2 in 2 months / 4 in 24 months across BoA cards) plus a 24-month same-card bonus limit.',
};

// Each card's `categories` map only lists categories where it earns an
// explicit bonus; `everyday` is the base/fallback rate every card has.
// Rate entries are either:
//   { type: 'multiplier', value: 4, program: 'MR' }  -> points/miles per $1
//   { type: 'pct', value: 3 }                        -> straight cash back %
// Optional `note` / `rotating` / `choice` flags surface caveats in the UI.
const CARDS = [
  {
    id: 'csp',
    name: 'Chase Sapphire Preferred',
    issuer: 'Chase',
    annualFee: 95,
    foreignTransactionFee: false,
    tags: ['personal', 'travel'],
    blurb: 'The standard-bearer mid-tier travel card — strong everyday multipliers for a $95 fee.',
    signupBonus: {
      type: 'points', amount: 60000, program: 'UR',
      spend: 4000, months: 3, estValue: 1230,
    },
    categories: {
      travel: { type: 'multiplier', value: 2, program: 'UR', note: '5x on travel booked through Chase Travel' },
      dining: { type: 'multiplier', value: 3, program: 'UR' },
      streaming: { type: 'multiplier', value: 3, program: 'UR' },
      everyday: { type: 'multiplier', value: 1, program: 'UR' },
    },
  },
  {
    id: 'csr',
    name: 'Chase Sapphire Reserve',
    issuer: 'Chase',
    annualFee: 795,
    foreignTransactionFee: false,
    tags: ['personal', 'travel', 'premium'],
    blurb: 'Premium travel card with a big bonus and rich (but fee-heavy) ongoing benefits.',
    signupBonus: {
      type: 'points', amount: 100000, program: 'UR',
      spend: 8000, months: 3, estValue: 2050,
      extra: 'Plus up to $300/yr in statement credits on Chase Travel purchases.',
    },
    categories: {
      travel: { type: 'multiplier', value: 4, program: 'UR', note: '8x on travel booked through Chase Travel' },
      dining: { type: 'multiplier', value: 3, program: 'UR' },
      everyday: { type: 'multiplier', value: 1, program: 'UR' },
    },
  },
  {
    id: 'cfu',
    name: 'Chase Freedom Unlimited',
    issuer: 'Chase',
    annualFee: 0,
    foreignTransactionFee: true,
    tags: ['personal', 'no-annual-fee', 'flat-rate'],
    blurb: 'No annual fee with solid flat-rate cash back and a couple of strong bonus categories.',
    signupBonus: { type: 'cash', amount: 200, spend: 500, months: 3, estValue: 200 },
    categories: {
      dining: { type: 'pct', value: 3 },
      drugstores: { type: 'pct', value: 3 },
      travel: { type: 'pct', value: 5, note: 'On travel booked through Chase Travel only' },
      everyday: { type: 'pct', value: 1.5 },
    },
  },
  {
    id: 'cff',
    name: 'Chase Freedom Flex',
    issuer: 'Chase',
    annualFee: 0,
    foreignTransactionFee: true,
    tags: ['personal', 'no-annual-fee', 'rotating'],
    blurb: 'Same base as Freedom Unlimited, plus rotating 5% categories if you remember to activate them.',
    signupBonus: { type: 'cash', amount: 200, spend: 500, months: 3, estValue: 200 },
    categories: {
      dining: { type: 'pct', value: 3 },
      drugstores: { type: 'pct', value: 3 },
      groceries: { type: 'pct', value: 5, rotating: true, note: 'Rotating quarterly category — activation required, capped at $1,500/quarter (shown here as an example quarter)' },
      everyday: { type: 'pct', value: 1 },
    },
  },
  {
    id: 'amex-gold',
    name: 'American Express Gold Card',
    issuer: 'American Express',
    annualFee: 325,
    foreignTransactionFee: false,
    tags: ['personal', 'dining', 'groceries'],
    blurb: 'Best-in-class for dining and US groceries, at the cost of a real annual fee.',
    signupBonus: { type: 'points', amount: 60000, program: 'MR', spend: 6000, months: 6, estValue: 1200 },
    categories: {
      dining: { type: 'multiplier', value: 4, program: 'MR', note: 'Up to $50k/yr, then 1x' },
      groceries: { type: 'multiplier', value: 4, program: 'MR', note: 'US supermarkets, up to $25k/yr, then 1x' },
      travel: { type: 'multiplier', value: 3, program: 'MR', note: 'Flights booked directly or via Amex Travel' },
      everyday: { type: 'multiplier', value: 1, program: 'MR' },
    },
  },
  {
    id: 'amex-plat',
    name: 'American Express Platinum Card',
    issuer: 'American Express',
    annualFee: 695,
    foreignTransactionFee: false,
    tags: ['personal', 'travel', 'premium'],
    blurb: 'Premium travel/lounge card. Huge bonus, but only really excels in one category.',
    signupBonus: { type: 'points', amount: 80000, program: 'MR', spend: 8000, months: 6, estValue: 1600 },
    categories: {
      travel: { type: 'multiplier', value: 5, program: 'MR', note: 'Flights booked directly/Amex Travel; 5x on prepaid Amex Travel hotels' },
      everyday: { type: 'multiplier', value: 1, program: 'MR' },
    },
  },
  {
    id: 'amex-bcp',
    name: 'Blue Cash Preferred® Card',
    issuer: 'American Express',
    annualFee: 95,
    foreignTransactionFee: true,
    tags: ['personal', 'groceries', 'streaming'],
    blurb: 'The grocery/streaming specialist — very hard to beat for US supermarket spend.',
    signupBonus: { type: 'cash', amount: 250, spend: 3000, months: 6, estValue: 250 },
    categories: {
      groceries: { type: 'pct', value: 6, note: 'US supermarkets, up to $6k/yr, then 1%' },
      streaming: { type: 'pct', value: 6, note: 'Select US streaming subscriptions' },
      gas: { type: 'pct', value: 3, note: 'US gas stations' },
      everyday: { type: 'pct', value: 1 },
    },
  },
  {
    id: 'amex-bce',
    name: 'Blue Cash Everyday® Card',
    issuer: 'American Express',
    annualFee: 0,
    foreignTransactionFee: true,
    tags: ['personal', 'no-annual-fee', 'groceries'],
    blurb: 'The no-fee version of the Blue Cash line — decent all-round bonus categories.',
    signupBonus: { type: 'cash', amount: 200, spend: 2000, months: 6, estValue: 200 },
    categories: {
      groceries: { type: 'pct', value: 3, note: 'US supermarkets, up to $6k/yr, then 1%' },
      onlineShopping: { type: 'pct', value: 3, note: 'US online retail, up to $6k/yr, then 1%' },
      gas: { type: 'pct', value: 3, note: 'US gas stations, up to $6k/yr, then 1%' },
      everyday: { type: 'pct', value: 1 },
    },
  },
  {
    id: 'citi-custom-cash',
    name: 'Citi Custom Cash® Card',
    issuer: 'Citi',
    annualFee: 0,
    foreignTransactionFee: true,
    tags: ['personal', 'no-annual-fee', 'auto-category'],
    blurb: 'Automatically gives 5% to whichever eligible category you spend most in each cycle — no activation needed.',
    signupBonus: { type: 'cash', amount: 200, spend: 1500, months: 6, estValue: 200 },
    categories: {
      dining: { type: 'pct', value: 5, choice: true, note: 'Only your single top-spend eligible category earns 5% each cycle, capped at $500 spend/month (then 1%)' },
      groceries: { type: 'pct', value: 5, choice: true, note: 'Only your single top-spend eligible category earns 5% each cycle, capped at $500 spend/month (then 1%)' },
      gas: { type: 'pct', value: 5, choice: true, note: 'Only your single top-spend eligible category earns 5% each cycle, capped at $500 spend/month (then 1%)' },
      drugstores: { type: 'pct', value: 5, choice: true, note: 'Only your single top-spend eligible category earns 5% each cycle, capped at $500 spend/month (then 1%)' },
      streaming: { type: 'pct', value: 5, choice: true, note: 'Only your single top-spend eligible category earns 5% each cycle, capped at $500 spend/month (then 1%)' },
      everyday: { type: 'pct', value: 1 },
    },
  },
  {
    id: 'citi-premier',
    name: 'Citi Strata Premier®',
    issuer: 'Citi',
    annualFee: 95,
    foreignTransactionFee: false,
    tags: ['personal', 'travel'],
    blurb: 'Broad 3x categories make this a strong do-it-all mid-tier card.',
    signupBonus: { type: 'points', amount: 75000, program: 'TY', spend: 4000, months: 3, estValue: 1350 },
    categories: {
      travel: { type: 'multiplier', value: 3, program: 'TY' },
      gas: { type: 'multiplier', value: 3, program: 'TY' },
      groceries: { type: 'multiplier', value: 3, program: 'TY', note: 'Supermarkets' },
      dining: { type: 'multiplier', value: 3, program: 'TY' },
      everyday: { type: 'multiplier', value: 1, program: 'TY' },
    },
  },
  {
    id: 'venture-x',
    name: 'Capital One Venture X',
    issuer: 'Capital One',
    annualFee: 395,
    foreignTransactionFee: false,
    tags: ['personal', 'travel', 'premium', 'flat-rate'],
    blurb: 'Premium card with a strong flat rate everywhere plus a $300 travel credit that offsets the fee.',
    signupBonus: {
      type: 'miles', amount: 75000, program: 'C1', spend: 4000, months: 3, estValue: 1388,
      extra: '+10,000-mile anniversary bonus every year, plus a $300 annual Capital One Travel credit.',
    },
    categories: {
      travel: { type: 'multiplier', value: 5, program: 'C1', note: '10x on hotels/rental cars, 5x on flights, via Capital One Travel' },
      everyday: { type: 'multiplier', value: 2, program: 'C1' },
    },
  },
  {
    id: 'savorone',
    name: 'Capital One SavorOne',
    issuer: 'Capital One',
    annualFee: 0,
    foreignTransactionFee: false,
    tags: ['personal', 'no-annual-fee', 'dining', 'entertainment'],
    blurb: 'No-fee flat 3% across dining, entertainment, groceries, and streaming.',
    signupBonus: { type: 'cash', amount: 200, spend: 500, months: 3, estValue: 200 },
    categories: {
      dining: { type: 'pct', value: 3 },
      entertainment: { type: 'pct', value: 3 },
      groceries: { type: 'pct', value: 3, note: 'Excludes superstores/wholesale clubs' },
      streaming: { type: 'pct', value: 3 },
      everyday: { type: 'pct', value: 1 },
    },
  },
  {
    id: 'discover-it',
    name: 'Discover it® Cash Back',
    issuer: 'Discover',
    annualFee: 0,
    foreignTransactionFee: false,
    tags: ['personal', 'no-annual-fee', 'rotating', 'churning-favorite'],
    blurb: 'Rotating 5% categories, plus Discover matches 100% of everything you earn in year one.',
    signupBonus: {
      type: 'match', amount: null, estValue: 150,
      notes: 'Discover matches 100% of all cash back earned in your first year — actual value scales with your spend, commonly $100-$300+.',
    },
    categories: {
      dining: { type: 'pct', value: 5, rotating: true, note: 'Rotating quarterly category — activation required, capped at $1,500/quarter' },
      groceries: { type: 'pct', value: 5, rotating: true, note: 'Rotating quarterly category — activation required, capped at $1,500/quarter' },
      gas: { type: 'pct', value: 5, rotating: true, note: 'Rotating quarterly category — activation required, capped at $1,500/quarter' },
      everyday: { type: 'pct', value: 1 },
    },
  },
  {
    id: 'wf-active-cash',
    name: 'Wells Fargo Active Cash',
    issuer: 'Wells Fargo',
    annualFee: 0,
    foreignTransactionFee: true,
    tags: ['personal', 'no-annual-fee', 'flat-rate'],
    blurb: 'The simplest option: a flat 2% on literally everything, no categories to track.',
    signupBonus: { type: 'cash', amount: 200, spend: 500, months: 3, estValue: 200 },
    categories: {
      everyday: { type: 'pct', value: 2 },
    },
  },
  {
    id: 'usbank-altitude-go',
    name: 'U.S. Bank Altitude® Go',
    issuer: 'U.S. Bank',
    annualFee: 0,
    foreignTransactionFee: false,
    tags: ['personal', 'no-annual-fee', 'dining'],
    blurb: 'No-fee dining specialist — 4x points at restaurants, takeout, and delivery.',
    signupBonus: { type: 'points', amount: 20000, program: 'USB', spend: 1000, months: 3, estValue: 200 },
    categories: {
      dining: { type: 'multiplier', value: 4, program: 'USB', note: 'Includes takeout & delivery' },
      groceries: { type: 'multiplier', value: 2, program: 'USB' },
      gas: { type: 'multiplier', value: 2, program: 'USB', note: 'Includes EV charging' },
      streaming: { type: 'multiplier', value: 2, program: 'USB' },
      everyday: { type: 'multiplier', value: 1, program: 'USB' },
    },
  },
  {
    id: 'boa-customized-cash',
    name: 'Bank of America® Customized Cash Rewards',
    issuer: 'Bank of America',
    annualFee: 0,
    foreignTransactionFee: true,
    tags: ['personal', 'no-annual-fee', 'choice-category'],
    blurb: 'You pick ONE 3% category each month; Preferred Rewards members can boost every rate up to 2.625x.',
    signupBonus: { type: 'cash', amount: 200, spend: 1000, months: 3, estValue: 200 },
    categories: {
      dining: { type: 'pct', value: 3, choice: true, note: 'Pick this as your one 3% category (gas/EV, online shopping, dining, travel, drug stores, or home improvement) — only the chosen category earns 3%' },
      gas: { type: 'pct', value: 3, choice: true, note: 'Pick this as your one 3% category — only the chosen category earns 3%' },
      onlineShopping: { type: 'pct', value: 3, choice: true, note: 'Pick this as your one 3% category — only the chosen category earns 3%' },
      drugstores: { type: 'pct', value: 3, choice: true, note: 'Pick this as your one 3% category — only the chosen category earns 3%' },
      groceries: { type: 'pct', value: 2, note: 'Also covers wholesale clubs; combined 2%/3% spend capped at $2,500/quarter' },
      everyday: { type: 'pct', value: 1 },
    },
  },
  {
    id: 'ink-preferred',
    name: 'Chase Ink Business Preferred®',
    issuer: 'Chase',
    annualFee: 95,
    foreignTransactionFee: false,
    tags: ['business', 'travel'],
    blurb: 'A churning favorite: one of the largest routinely-available bonuses, on a business card.',
    signupBonus: { type: 'points', amount: 100000, program: 'UR', spend: 8000, months: 3, estValue: 2050 },
    categories: {
      travel: { type: 'multiplier', value: 3, program: 'UR', note: 'Also shipping, ads on social/search, and internet/cable/phone — combined cap $150k/yr' },
      everyday: { type: 'multiplier', value: 1, program: 'UR' },
    },
  },
  {
    id: 'amex-biz-gold',
    name: 'American Express Business Gold Card',
    issuer: 'American Express',
    annualFee: 375,
    foreignTransactionFee: false,
    tags: ['business', 'flexible-category'],
    blurb: 'Automatically gives 4x to your top 2 spending categories each cycle, from a list of 6.',
    signupBonus: { type: 'points', amount: 70000, program: 'MR', spend: 10000, months: 6, estValue: 1400 },
    categories: {
      dining: { type: 'multiplier', value: 4, program: 'MR', choice: true, note: '4x applies to your top 2 of 6 eligible categories/cycle (restaurants, gas, shipping, computers/software, advertising, wireless), combined cap $150k/yr' },
      gas: { type: 'multiplier', value: 4, program: 'MR', choice: true, note: '4x applies to your top 2 of 6 eligible categories/cycle, combined cap $150k/yr' },
      everyday: { type: 'multiplier', value: 1, program: 'MR' },
    },
  },
];
