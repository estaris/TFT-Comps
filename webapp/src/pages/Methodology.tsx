const WEIGHTS: { label: string; pct: string; body: string }[] = [
  { label: 'Category earn rate', pct: '45%', body: 'The rate that matters for the category you picked, converted to a comparable cash-back-equivalent percent (points and miles are valued at a realistic, non-maximalist redemption estimate, not a 1¢ cash-out).' },
  { label: 'Annual fee drag', pct: '20%', body: 'How much of that category’s earnings the annual fee actually eats, at your assumed spend. A $0 card always scores full marks here; a $695 card needs a lot of qualifying spend to catch up.' },
  { label: 'Friction penalty', pct: '15%', body: 'Rotating categories that need quarterly activation lose the most. "Choice" categories (only your single top-spend category earns the bonus) lose less. Hard dollar caps lose a little.' },
  { label: 'Breadth', pct: '10%', body: 'How useful the card is outside the category you picked — a niche specialist scores lower here than a card that’s also decent everywhere else.' },
  { label: 'Welcome offer', pct: '10%', body: 'The sign-up bonus’s estimated dollar value, folded into the score as part of year-one value rather than judged on its own.' },
];

export default function Methodology() {
  return (
    <div className="max-w-content mx-auto px-5 py-10 max-w-3xl">
      <h1 className="font-display text-3xl font-semibold mb-4">How we rank</h1>
      <p className="text-ink-muted dark:text-ink-dark-muted mb-8">
        Every ranking on this site runs the same real scorer against the same underlying data — nothing is manually reordered. Here's what actually
        goes into the number.
      </p>

      <div className="space-y-6 mb-10">
        {WEIGHTS.map((w) => (
          <div key={w.label} className="flex gap-5">
            <span className="font-mono text-lg font-semibold text-amber-600 dark:text-amber-300 w-16 shrink-0 tabular">{w.pct}</span>
            <div>
              <h3 className="font-display font-semibold mb-1">{w.label}</h3>
              <p className="text-sm text-ink-muted dark:text-ink-dark-muted">{w.body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-line dark:border-line-dark p-5 mb-8">
        <h2 className="font-display text-lg font-semibold mb-2">Why scores move between categories</h2>
        <p className="text-sm text-ink-muted dark:text-ink-dark-muted">
          Every component above is scored relative to the other cards shown for that category — not against some fixed absolute scale. That means
          a card's match score can look different on "Groceries" than on "Gas", even though its underlying rates never change: it's being judged
          against a different field of competitors each time.
        </p>
      </div>

      <div className="rounded-2xl border border-line dark:border-line-dark p-5 mb-8">
        <h2 className="font-display text-lg font-semibold mb-2">"Top cards" is different on purpose</h2>
        <p className="text-sm text-ink-muted dark:text-ink-dark-muted">
          Top cards blends four everyday buckets — groceries, restaurants, gas, and unbonused "everything else" spend — weighted by typical
          dollar amounts, so a card can't top this list purely on one niche multiplier.
        </p>
      </div>

      <div className="rounded-2xl bg-paper-alt dark:bg-paper-dark p-5">
        <h2 className="font-display text-lg font-semibold mb-2">This is a demo</h2>
        <p className="text-sm text-ink-muted dark:text-ink-dark-muted">
          Rates, fees, and offers are illustrative and hand-entered, modeled on real consumer card products but not a live feed. Card art is
          generated CSS, not issuer imagery. Verify current terms directly with the issuer before applying anywhere.
        </p>
      </div>
    </div>
  );
}
