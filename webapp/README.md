# Credit Card Recommender

A simple static site that recommends credit cards two ways:

- **By Category** — pick the categories you spend the most in (dining,
  groceries, travel, gas, streaming, drugstores, online shopping,
  entertainment, everything else) and get cards ranked by their blended
  effective return across those categories, plus an estimated annual $
  value at whatever monthly spend you enter.
- **Churning (Sign-Up Bonuses)** — cards ranked by estimated sign-up bonus
  value, with filters for no-annual-fee-only and business cards, and each
  issuer's approval/bonus-eligibility rules (Chase 5/24, Amex "once per
  lifetime", etc.) called out so you don't waste an application.

No build step, no dependencies, no backend — just static HTML/CSS/JS.

## Running it

```bash
cd webapp
npx serve .
# or: python3 -m http.server 8080
```

Then open the printed URL. You can also just open `index.html` directly
in a browser.

## Structure

- `index.html` — page shell/markup for both tabs.
- `styles.css` — styling (light/dark mode via `prefers-color-scheme`).
- `data.js` — the card database (`CARDS`), category list (`CATEGORIES`),
  point valuations (`POINT_VALUES`), and issuer eligibility notes
  (`ISSUER_RULES`).
- `app.js` — scoring logic and rendering; no framework.

## Updating card data

Everything lives in `data.js`. Each card has a `categories` map where each
entry is either:

```js
{ type: 'multiplier', value: 4, program: 'MR' }  // 4x Amex Membership Rewards
{ type: 'pct', value: 3 }                        // flat 3% cash back
```

`app.js` converts multiplier rates into a comparable cash-back-equivalent
percentage using the redemption values in `POINT_VALUES`, so cards earning
points/miles and cards earning straight cash back can be ranked side by
side. Optional flags: `rotating: true` (activation-required rotating
categories), `choice: true` (only one of several possible categories
actually earns the bonus), and `note` (free-text caveat shown in the UI).

**Disclaimer:** rates, bonuses, and caps here are hand-entered estimates
based on publicly available terms as of when they were added. Issuers
change these often — always verify current terms on the issuer's site
before applying.
