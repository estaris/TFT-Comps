import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { CARDS } from '../data/cards';
import type { Chip, SpendCategory } from '../types';
import { CATEGORY_LABEL, DEFAULT_ANNUAL_SPEND } from '../types';
import { PrimaryChipRow, SecondaryChipRow, CHIPS } from '../components/CategoryChips';
import FilterBar from '../components/FilterBar';
import ValueEstimate from '../components/ValueEstimate';
import CardTile from '../components/CardTile';
import { applyFilters, applySort, cardsForChip, scoreForCategory, scoreForTop, DEFAULT_FILTERS, type ResultFilters, type SortMode } from '../lib/scoring';
import { fmtMoney } from '../lib/format';

const RESULTS_CAP = 10;

export default function CategoryResults() {
  const { chip: chipParam } = useParams<{ chip: string }>();
  const navigate = useNavigate();
  const isValid = CHIPS.some((c) => c.id === chipParam);
  // Hooks below must run unconditionally, so fall back to a valid chip for
  // their bookkeeping and redirect at the very end if the URL was bogus.
  const chip = (isValid ? chipParam : 'top') as Chip;

  const [secondary, setSecondary] = useState<Chip | null>(null);
  const [filters, setFilters] = useState<ResultFilters>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<SortMode>('match');
  const [annualSpend, setAnnualSpend] = useState<number>(chip === 'top' ? 0 : DEFAULT_ANNUAL_SPEND[chip as SpendCategory]);

  // Reset per-category state when the active chip changes.
  const [lastChip, setLastChip] = useState(chip);
  if (lastChip !== chip) {
    setLastChip(chip);
    setSecondary(null);
    setAnnualSpend(chip === 'top' ? 0 : DEFAULT_ANNUAL_SPEND[chip as SpendCategory]);
  }

  const pool = useMemo(() => cardsForChip(CARDS, chip), [chip]);

  const rows = useMemo(() => {
    let scored = chip === 'top' ? scoreForTop(pool) : scoreForCategory(pool, chip as SpendCategory, annualSpend);
    scored = applyFilters(scored, filters);
    if (sort === 'match' && secondary) {
      const secScores = new Map(scoreForCategory(pool, secondary as SpendCategory).map((r) => [r.card.id, r.effectivePct]));
      scored = [...scored].sort((a, b) => b.matchScore - a.matchScore || (secScores.get(b.card.id) ?? 0) - (secScores.get(a.card.id) ?? 0));
    } else {
      scored = applySort(scored, sort);
    }
    return scored;
  }, [pool, chip, annualSpend, filters, sort, secondary]);

  const headline = chip === 'top' ? 'Editors’ top cards, blended across everyday spend' : `Best cards for ${CATEGORY_LABEL[chip as SpendCategory].toLowerCase()}`;

  if (!isValid) return <Navigate to="/cards/top" replace />;

  return (
    <div className="max-w-content mx-auto px-5 py-10">
      <div className="mb-6">
        <PrimaryChipRow active={chip} onSelect={(c) => navigate(`/cards/${c}`)} />
      </div>

      <h1 className="font-display text-3xl font-semibold mb-2">{headline}</h1>
      <p className="text-ink-muted dark:text-ink-dark-muted mb-6 max-w-2xl">
        {chip === 'top'
          ? 'Ranked by blended value across groceries, restaurants, gas, and everyday unbonused spend — not by one niche rate.'
          : `Ranked for someone who spends about ${fmtMoney(DEFAULT_ANNUAL_SPEND[chip as SpendCategory])}/yr here. Edit it below to see how the ranking shifts.`}
      </p>

      {chip !== 'top' && (
        <div className="mb-6">
          <ValueEstimate
            label={`Typical annual spend on ${CATEGORY_LABEL[chip as SpendCategory].toLowerCase()}`}
            value={annualSpend}
            onChange={setAnnualSpend}
            resultLabel="Best card earns about"
            resultValue={(annualSpend * (rows[0]?.effectivePct ?? 0)) / 100}
          />
        </div>
      )}

      <div className="mb-6">
        <SecondaryChipRow active={chip} secondary={secondary} onToggle={(c) => setSecondary((s) => (s === c ? null : c))} />
      </div>

      <div className="mb-6 pb-6 border-b border-line dark:border-line-dark">
        <FilterBar filters={filters} onFilters={setFilters} sort={sort} onSort={setSort} />
      </div>

      <p className="text-sm text-ink-faint dark:text-ink-dark-faint mb-4">
        Showing {Math.min(rows.length, RESULTS_CAP)} of {rows.length} matching card{rows.length === 1 ? '' : 's'}
      </p>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong dark:border-line-dark-strong p-10 text-center text-ink-muted dark:text-ink-dark-muted">
          No cards match these filters. Try loosening the annual fee or credit filter.
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-16">
          {rows.slice(0, RESULTS_CAP).map((scored, i) => (
            <CardTile key={scored.card.id} scored={scored} rank={i} chip={chip} secondary={secondary} />
          ))}
        </div>
      )}
    </div>
  );
}
