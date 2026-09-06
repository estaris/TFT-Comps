import { Link } from 'react-router-dom';
import { CARDS } from '../data/cards';
import { scoreForTop } from '../lib/scoring';
import { reasonFor } from '../lib/reason';
import { fmtMoney } from '../lib/format';
import { CategoryChipLinks } from '../components/CategoryChips';
import CardArt from '../components/CardArt';

const STEPS = [
  { n: '01', title: 'Pick where you spend', body: 'Restaurants, groceries, gas — tap the category that eats the most of your budget.' },
  { n: '02', title: 'See ranked matches', body: 'A scored, ranked shortlist for that category — never a 50-card catalog dump.' },
  { n: '03', title: 'Compare 2–3 side by side', body: 'Add your favorites to a compare tray and see exactly what wins where.' },
];

export default function Home() {
  const featured = scoreForTop(CARDS).slice(0, 3);

  return (
    <div className="max-w-content mx-auto px-5 py-12 sm:py-16">
      <section className="max-w-2xl mb-14">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-300 mb-3">A calmer way to pick a card</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.08] mb-5">Find the right card for how you spend</h1>
        <p className="text-lg text-ink-muted dark:text-ink-dark-muted">
          Tell us where your money actually goes. We'll rank a short list of cards for that category and explain the pick in one sentence — no
          fifty-card catalog, no jargon.
        </p>
      </section>

      <section className="mb-16">
        <CategoryChipLinks />
      </section>

      <section className="mb-16 grid sm:grid-cols-3 gap-6">
        {STEPS.map((step) => (
          <div key={step.n}>
            <span className="font-mono text-sm text-ink-faint dark:text-ink-dark-faint">{step.n}</span>
            <h3 className="font-display text-lg font-semibold mt-1 mb-1.5">{step.title}</h3>
            <p className="text-sm text-ink-muted dark:text-ink-dark-muted">{step.body}</p>
          </div>
        ))}
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-5">
          <h2 className="font-display text-2xl font-semibold">Top cards right now</h2>
          <Link to="/cards/top" className="text-sm font-medium text-amber-600 dark:text-amber-300 hover:underline">
            See the full ranking →
          </Link>
        </div>
        <div className="grid sm:grid-cols-3 gap-5">
          {featured.map((scored) => (
            <Link
              key={scored.card.id}
              to={`/card/${scored.card.slug}`}
              className="group rounded-2xl border border-line dark:border-line-dark bg-white dark:bg-paper-dark-alt p-4 flex flex-col gap-3 hover:border-amber-500 hover:shadow-md transition-all"
            >
              <CardArt card={scored.card} size="md" />
              <div>
                <p className="font-display font-semibold">{scored.card.name}</p>
                <p className="text-xs text-ink-muted dark:text-ink-dark-muted mb-2">
                  {scored.card.issuer} &middot; {scored.card.annualFee === 0 ? 'No annual fee' : `${fmtMoney(scored.card.annualFee)}/yr`}
                </p>
                <p className="text-sm text-ink-muted dark:text-ink-dark-muted">{reasonFor(scored, 'top')}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
