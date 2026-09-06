import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { CARDS } from '../data/cards';
import type { Chip, SpendCategory } from '../types';
import { CATEGORY_LABEL, SPEND_CATEGORIES } from '../types';
import { describeRate, fmtMoney, welcomeOfferSummary } from '../lib/format';
import { reasonFor } from '../lib/reason';
import { scoreForCategory } from '../lib/scoring';
import { useCompare } from '../context/CompareContext';
import CardArt from '../components/CardArt';
import StarRating from '../components/StarRating';

export default function CardDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const card = CARDS.find((c) => c.slug === slug);
  const { isSelected, toggle, isFull } = useCompare();

  if (!card) return <Navigate to="/cards/top" replace />;

  const fromParam = searchParams.get('from');
  const activeChip: Chip = (fromParam && (SPEND_CATEGORIES as string[]).includes(fromParam) ? fromParam : card.categories.find((c) => c !== 'top') ?? 'top') as Chip;
  const [scored] = scoreForCategory([card], activeChip === 'top' ? 'restaurants' : (activeChip as SpendCategory));
  const selected = isSelected(card.id);

  const otherCategories = card.categories.filter((c) => c !== activeChip && c !== 'top');

  return (
    <div className="max-w-content mx-auto px-5 py-10">
      <Link to={`/cards/${activeChip}`} className="text-sm text-ink-faint hover:text-ink dark:hover:text-ink-dark mb-6 inline-block">
        ← Back to {activeChip === 'top' ? 'top cards' : CATEGORY_LABEL[activeChip as SpendCategory].toLowerCase()}
      </Link>

      <div className="grid md:grid-cols-[300px_1fr] gap-8 mb-10">
        <CardArt card={card} size="lg" />
        <div>
          <span className="inline-block text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-300 mb-2">
            {activeChip === 'top' ? 'Editors’ top pick' : `Best for ${CATEGORY_LABEL[activeChip as SpendCategory].toLowerCase()}`}
          </span>
          <h1 className="font-display text-3xl font-semibold mb-1">{card.name}</h1>
          <p className="text-ink-muted dark:text-ink-dark-muted mb-3">
            {card.issuer} &middot; {card.network} &middot; {card.annualFee === 0 ? 'No annual fee' : `${fmtMoney(card.annualFee)}/yr`}
          </p>
          <StarRating score={card.editorialScore} className="mb-4" />
          <p className="text-base mb-5 max-w-xl">{reasonFor(scored, activeChip)}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => toggle(card.id)}
              disabled={!selected && isFull}
              className={`text-sm font-medium rounded-full px-4 py-2 border transition-colors disabled:opacity-40 ${
                selected ? 'bg-ink text-paper border-ink dark:bg-amber-300 dark:text-ink-dark dark:border-amber-300' : 'border-line-strong dark:border-line-dark-strong hover:border-amber-500'
              }`}
            >
              {selected ? 'Added to compare ✓' : 'Add to compare'}
            </button>
            <button type="button" disabled className="text-sm font-semibold rounded-full px-4 py-2 bg-amber-500/50 text-white cursor-not-allowed" title="Demo only — no real application flow">
              See rates &amp; apply (demo)
            </button>
          </div>
        </div>
      </div>

      <section className="mb-10">
        <h2 className="font-display text-xl font-semibold mb-4">Rewards by category</h2>
        <div className="rounded-2xl border border-line dark:border-line-dark divide-y divide-line dark:divide-line-dark overflow-hidden">
          {[...SPEND_CATEGORIES, 'other' as const].map((cat) => {
            const entry = card.earnRates[cat];
            const isActive = cat === activeChip;
            return (
              <div key={cat} className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${isActive ? 'bg-amber-50 dark:bg-amber-500/10' : ''}`}>
                <div>
                  <p className={`text-sm font-medium ${isActive ? 'text-amber-700 dark:text-amber-300' : ''}`}>{cat === 'other' ? 'Everything else' : CATEGORY_LABEL[cat]}</p>
                  {entry.capNote && <p className="text-xs text-ink-faint dark:text-ink-dark-faint mt-0.5 max-w-md">{entry.capNote}</p>}
                </div>
                <p className={`font-mono text-sm tabular ${isActive ? 'font-semibold text-amber-700 dark:text-amber-300' : ''}`}>{describeRate(entry, card)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid sm:grid-cols-3 gap-6 mb-10">
        <InfoBlock label="Welcome offer" value={welcomeOfferSummary(card)} />
        <InfoBlock label="Recommended credit" value={capitalize(card.recommendedCredit)} />
        <InfoBlock label="Foreign transaction fee" value={card.foreignTransactionFee ? 'Yes, ~3%' : 'None'} />
      </section>

      <section className="grid sm:grid-cols-2 gap-8 mb-10">
        <div>
          <h2 className="font-display text-lg font-semibold mb-3">Pros</h2>
          <ul className="space-y-2">
            {card.pros.map((p) => (
              <li key={p} className="text-sm flex gap-2">
                <span className="text-good dark:text-good-dark shrink-0">+</span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold mb-3">Cons</h2>
          <ul className="space-y-2">
            {card.cons.map((c) => (
              <li key={c} className="text-sm flex gap-2">
                <span className="text-warn dark:text-warn-dark shrink-0">–</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {otherCategories.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-semibold mb-3">Also good for</h2>
          <div className="flex flex-wrap gap-2">
            {otherCategories.map((cat) => (
              <Link
                key={cat}
                to={`/cards/${cat}`}
                className="text-sm rounded-full border border-line-strong dark:border-line-dark-strong px-3 py-1.5 hover:border-amber-500 transition-colors"
              >
                {CATEGORY_LABEL[cat as SpendCategory]}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line dark:border-line-dark p-4">
      <p className="text-xs uppercase tracking-wide text-ink-faint dark:text-ink-dark-faint mb-1">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
