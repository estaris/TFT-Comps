import { Link } from 'react-router-dom';
import type { Chip } from '../types';
import { CATEGORY_LABEL } from '../types';
import { describeRate, fmtMoney, welcomeOfferSummary } from '../lib/format';
import { bestForLabel, reasonFor } from '../lib/reason';
import type { ScoredCard } from '../lib/scoring';
import { useCompare } from '../context/CompareContext';
import CardArt from './CardArt';
import StarRating from './StarRating';

export default function CardTile({ scored, rank, chip, secondary }: { scored: ScoredCard; rank: number; chip: Chip; secondary: Chip | null }) {
  const { card, rateEntry, year1Value } = scored;
  const { isSelected, toggle, isFull } = useCompare();
  const selected = isSelected(card.id);
  const secondaryRate = secondary ? card.earnRates[secondary as Exclude<Chip, 'top'>] ?? card.earnRates.other : null;

  return (
    <article className="rounded-2xl border border-line dark:border-line-dark bg-white dark:bg-paper-dark-alt p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-6">
      <div className="flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 sm:w-[190px] shrink-0">
        <CardArt card={card} size="sm" />
        <span className="text-xs font-mono text-ink-faint dark:text-ink-dark-faint tabular sm:mt-1">No. {String(rank + 1).padStart(2, '0')}</span>
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-300 mb-1">{bestForLabel(rank, chip)}</span>
            <h3 className="font-display text-lg font-semibold leading-tight">{card.name}</h3>
            <p className="text-sm text-ink-muted dark:text-ink-dark-muted">
              {card.issuer} &middot; {card.annualFee === 0 ? 'No annual fee' : `${fmtMoney(card.annualFee)}/yr`}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-xl font-semibold tabular text-amber-600 dark:text-amber-300">{describeRate(rateEntry, card).split(' (')[0]}</p>
            <p className="text-[11px] uppercase tracking-wide text-ink-faint dark:text-ink-dark-faint">{chip === 'top' ? 'blended everyday rate' : `at ${CATEGORY_LABEL[chip as Exclude<Chip, 'top'>].toLowerCase()}`}</p>
          </div>
        </div>

        <p className="text-sm text-ink-muted dark:text-ink-dark-muted">{reasonFor(scored, chip)}</p>

        <div className="flex flex-wrap gap-2">
          {rateEntry.capNote && (
            <span className="text-[11px] rounded-full bg-warn/10 text-warn dark:text-warn-dark px-2 py-0.5">
              {rateEntry.rotating ? 'Rotating · activation required' : rateEntry.choice ? 'Choice category' : 'Spending cap applies'}
            </span>
          )}
          {secondary && secondaryRate && (
            <span className="text-[11px] rounded-full bg-paper-alt dark:bg-paper-dark px-2 py-0.5 text-ink-muted dark:text-ink-dark-muted">
              {CATEGORY_LABEL[secondary as Exclude<Chip, 'top'>]}: {describeRate(secondaryRate, card)}
            </span>
          )}
          <span className="text-[11px] rounded-full bg-paper-alt dark:bg-paper-dark px-2 py-0.5 text-ink-muted dark:text-ink-dark-muted">Welcome: {welcomeOfferSummary(card)}</span>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line dark:border-line-dark">
          <div className="flex items-center gap-3">
            <StarRating score={card.editorialScore} />
            <p className="text-sm">
              Est. year-1 value <strong className="font-mono tabular">{fmtMoney(year1Value)}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggle(card.id)}
              disabled={!selected && isFull}
              className={`text-sm font-medium rounded-full px-3.5 py-1.5 border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                selected
                  ? 'bg-ink text-paper border-ink dark:bg-amber-300 dark:text-ink-dark dark:border-amber-300'
                  : 'border-line-strong dark:border-line-dark-strong hover:border-amber-500'
              }`}
            >
              {selected ? 'Added ✓' : 'Add to compare'}
            </button>
            <Link to={`/card/${card.slug}?from=${chip}`} className="text-sm font-medium rounded-full px-3.5 py-1.5 bg-amber-500 text-white hover:bg-amber-600 transition-colors">
              View details
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
