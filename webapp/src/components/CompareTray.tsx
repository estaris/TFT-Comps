import { Link } from 'react-router-dom';
import { CARDS } from '../data/cards';
import { MAX_COMPARE, useCompare } from '../context/CompareContext';

export default function CompareTray() {
  const { ids, remove, clear } = useCompare();
  if (ids.length === 0) return null;
  const cards = ids.map((id) => CARDS.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 border-t border-line dark:border-line-dark bg-white/95 dark:bg-paper-dark-alt/95 backdrop-blur">
      <div className="max-w-content mx-auto px-4 sm:px-5 py-3 flex items-center gap-3">
        <div className="flex-1 flex items-center gap-2 overflow-x-auto">
          {cards.map((card) => (
            <span key={card.id} className="inline-flex items-center gap-1.5 shrink-0 rounded-full bg-paper-alt dark:bg-paper-dark pl-3 pr-1.5 py-1 text-xs font-medium">
              {card.name}
              <button
                type="button"
                onClick={() => remove(card.id)}
                aria-label={`Remove ${card.name} from compare`}
                className="w-4 h-4 rounded-full flex items-center justify-center text-ink-faint hover:text-warn hover:bg-warn/10"
              >
                ×
              </button>
            </span>
          ))}
          {ids.length < MAX_COMPARE && <span className="text-xs text-ink-faint dark:text-ink-dark-faint shrink-0">Add up to {MAX_COMPARE - ids.length} more</span>}
        </div>
        <button type="button" onClick={clear} className="hidden sm:inline text-xs text-ink-faint dark:text-ink-dark-faint hover:text-warn shrink-0">
          Clear
        </button>
        <Link to="/compare" className="shrink-0 rounded-full bg-ink text-paper dark:bg-amber-300 dark:text-ink-dark px-4 py-2 text-sm font-semibold hover:opacity-90">
          Compare ({ids.length})
        </Link>
      </div>
    </div>
  );
}
