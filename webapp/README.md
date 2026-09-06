# Rewards Ledger

Help someone pick 1–3 credit cards by spend category, then compare a short
ranked list — never a catalog dump of every card on the market.

**Stack:** React + Vite + TypeScript + Tailwind CSS + React Router. (The
product brief's preferred stack was Next.js; this uses its own stated
fallback — Vite instead of Next — since everything here runs client-side
against a local data file with no backend, so Next's server/SSR machinery
buys nothing.)

## Running it

```bash
cd webapp
npm install
npm run dev       # http://localhost:5173, hot reload
npm run build     # type-checks, then builds dist/ (static, deploy anywhere)
npm run preview   # serve the production build locally
```

## Site map

| Route | Page |
| --- | --- |
| `/` | Home — hero, the 8 Find chips, "how it works", 3 featured top cards |
| `/cards/:chip` | Results for one Find chip (`top`, `restaurants`, `groceries`, `gas`, `transit`, `hotels`, `airlines`, `fitness`) |
| `/card/:slug` | Card detail — rewards breakdown, fees, pros/cons, "also good for" |
| `/compare` | Side-by-side compare, up to 3 cards (`?ids=a,b,c` is shareable) |
| `/methodology` | Plain-language explanation of the scoring |
| `/about` | About + affiliate/disclaimer copy |

`/card/[slug]` (singular) is used instead of the brief's `/cards/[slug]` —
sharing the `/cards/` prefix with `/cards/:chip` would make `/cards/top` and
`/cards/some-card-slug` ambiguous under a single dynamic segment.

## Project structure

```
src/
  types.ts              Card/category/rate type definitions + constants
  data/cards.ts          The 15-card demo catalog
  lib/
    format.ts            Money/percent formatting, effective-rate math
    scoring.ts            The ranking engine (see below)
    reason.ts             One-sentence "why this card" + best-for labels
  context/CompareContext.tsx   Compare-tray selection, persisted to localStorage
  components/            CategoryChips, CardArt, CardTile, FilterBar,
                          CompareTray, CompareTable, ValueEstimate, ...
  pages/                 Home, CategoryResults, CardDetail, Compare,
                          Methodology, About
```

## How ranking works

`lib/scoring.ts` implements a real (if simplified) weighted scorer — nothing
is hand-ordered. For the active category:

| Weight | Component |
| --- | --- |
| 45% | Category earn rate, converted to a cash-back-equivalent % |
| 20% | Annual fee drag vs. that category's expected annual rewards |
| 15% | Friction penalty (rotating > choice-category > hard cap) |
| 10% | Breadth — how useful the card is outside this one category |
| 10% | Welcome offer, amortized into year-1 value |

Each component is min-max normalized **within the candidate pool for that
chip**, so a match score reflects "best of these cards," not an arbitrary
absolute scale — the same card can score differently on "Groceries" vs.
"Gas" even though its rates haven't changed. "Top cards" uses a different
formula on purpose: it blends four everyday buckets (groceries, restaurants,
gas, unbonused "other" spend) weighted by typical dollar amounts, so no
card can top that list on one niche multiplier alone. Full writeup at
`/methodology`.

Picking a **secondary category** on a results page doesn't re-run the
search — it only breaks ties among cards with equal match scores, per the
product brief ("secondary is a tie-breaker, not a second full search").

## Adding a card

Add an entry to `CARDS` in `src/data/cards.ts` following the `CreditCard`
type in `src/types.ts`. Notes:

- `earnRates` needs all 7 spend categories plus `other` (the everyday
  fallback rate) — use `card.earnRates.other` as the pattern for a category
  the card doesn't specially bonus.
- `art` is a CSS gradient descriptor (`from`/`to`/`fg`), not an image file —
  card faces are generated, never scraped issuer imagery.
- `categories` controls which Find chips the card is eligible to appear
  under — a card only shows up on `/cards/groceries` if `'groceries'` (or
  `'top'` for the top-cards view) is in that list.
- `pointValueCents` is only used for `payoutType: 'points'` cards, to
  convert a raw multiplier into a comparable cash-back-equivalent percent.

## Data disclaimer

Rates, fees, and offers are hand-entered, illustrative sample data modeled
on real consumer card products — not a live feed. No accounts, no real
applications, no credit checks. Verify current terms directly with the
issuer before applying anywhere.
