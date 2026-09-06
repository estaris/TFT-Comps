import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CARDS } from '../data/cards';
import { useCompare } from '../context/CompareContext';
import CompareTable from '../components/CompareTable';
import { CategoryChipLinks } from '../components/CategoryChips';

export default function Compare() {
  const { ids, setAll } = useCompare();
  const [searchParams, setSearchParams] = useSearchParams();
  const adoptedFromUrl = useRef(false);

  // A shareable /compare?ids=a,b,c link seeds the compare selection once.
  useEffect(() => {
    if (adoptedFromUrl.current) return;
    adoptedFromUrl.current = true;
    const fromUrl = searchParams.get('ids');
    if (fromUrl) {
      const requested = fromUrl.split(',').filter((id) => CARDS.some((c) => c.id === id));
      if (requested.length > 0) setAll(requested);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the URL in sync so the current comparison is always shareable.
  useEffect(() => {
    if (!adoptedFromUrl.current) return;
    const next = ids.join(',');
    if (next !== (searchParams.get('ids') ?? '')) {
      setSearchParams(next ? { ids: next } : {}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  const cards = ids.map((id) => CARDS.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <div className="max-w-content mx-auto px-5 py-10">
      <h1 className="font-display text-3xl font-semibold mb-2">Compare cards</h1>
      <p className="text-ink-muted dark:text-ink-dark-muted mb-8 max-w-2xl">Up to three cards, side by side. Differences are highlighted; identical rows are dimmed.</p>

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong dark:border-line-dark-strong p-10 text-center text-ink-muted dark:text-ink-dark-muted mb-10">
          <p className="mb-5">Nothing to compare yet — add a card from any category page first.</p>
          <CategoryChipLinks className="max-w-xl mx-auto" />
        </div>
      ) : cards.length === 1 ? (
        <div className="rounded-2xl border border-dashed border-line-strong dark:border-line-dark-strong p-8 text-center text-ink-muted dark:text-ink-dark-muted mb-10">
          Add at least one more card to see a real comparison. <Link to="/cards/top" className="text-amber-600 dark:text-amber-300 font-medium hover:underline">Browse cards →</Link>
        </div>
      ) : (
        <CompareTable cards={cards} />
      )}
    </div>
  );
}
