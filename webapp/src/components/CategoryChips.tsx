import { Link } from 'react-router-dom';
import type { Chip } from '../types';
import { CATEGORY_LABEL, SPEND_CATEGORIES } from '../types';
import Icon from './Icon';

export const CHIPS: { id: Chip; label: string }[] = [
  { id: 'top', label: 'Top cards' },
  ...SPEND_CATEGORIES.map((c) => ({ id: c as Chip, label: CATEGORY_LABEL[c] })),
];

/** The eight Find chips as navigation links — home page discovery grid. */
export function CategoryChipLinks({ className = '' }: { className?: string }) {
  return (
    <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 ${className}`}>
      {CHIPS.map((chip) => (
        <Link
          key={chip.id}
          to={`/cards/${chip.id}`}
          className="group flex flex-col items-center gap-2.5 rounded-2xl border border-line dark:border-line-dark bg-white dark:bg-paper-dark-alt px-4 py-6 text-center transition-all hover:border-amber-500 hover:shadow-md hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          <span className="w-11 h-11 rounded-full flex items-center justify-center bg-paper-alt dark:bg-paper-dark text-ink-muted dark:text-ink-dark-muted group-hover:bg-amber-50 group-hover:text-amber-600 dark:group-hover:bg-amber-500/10 dark:group-hover:text-amber-300 transition-colors">
            <Icon id={chip.id} />
          </span>
          <span className="font-medium text-sm">{chip.label}</span>
        </Link>
      ))}
    </div>
  );
}

/** Primary category switcher shown at the top of a results page. */
export function PrimaryChipRow({ active, onSelect }: { active: Chip; onSelect: (c: Chip) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Spend category">
      {CHIPS.map((chip) => {
        const isActive = chip.id === active;
        return (
          <button
            key={chip.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(chip.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 ${
              isActive
                ? 'bg-ink text-paper border-ink dark:bg-amber-300 dark:text-ink-dark dark:border-amber-300'
                : 'border-line-strong dark:border-line-dark-strong text-ink-muted dark:text-ink-dark-muted hover:border-amber-500 hover:text-ink dark:hover:text-ink-dark'
            }`}
          >
            <Icon id={chip.id} className="w-4 h-4" />
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}

/** Optional single secondary category — a tie-breaker, not a second search. */
export function SecondaryChipRow({ active, secondary, onToggle }: { active: Chip; secondary: Chip | null; onToggle: (c: Chip) => void }) {
  const options = CHIPS.filter((c) => c.id !== 'top' && c.id !== active);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs uppercase tracking-wide text-ink-faint dark:text-ink-dark-faint mr-1">Also weigh:</span>
      {options.map((chip) => {
        const isActive = chip.id === secondary;
        return (
          <button
            key={chip.id}
            type="button"
            onClick={() => onToggle(chip.id)}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 ${
              isActive
                ? 'bg-amber-50 border-amber-400 text-amber-600 dark:bg-amber-500/10 dark:border-amber-300 dark:text-amber-300'
                : 'border-line dark:border-line-dark text-ink-faint dark:text-ink-dark-faint hover:border-amber-400'
            }`}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
