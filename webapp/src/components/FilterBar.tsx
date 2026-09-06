import type { ReactNode } from 'react';
import type { ResultFilters, SortMode } from '../lib/scoring';

export default function FilterBar({
  filters,
  onFilters,
  sort,
  onSort,
}: {
  filters: ResultFilters;
  onFilters: (f: ResultFilters) => void;
  sort: SortMode;
  onSort: (s: SortMode) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
      <Field label="Payout">
        <select className="select" value={filters.payout} onChange={(e) => onFilters({ ...filters, payout: e.target.value as ResultFilters['payout'] })}>
          <option value="either">Either</option>
          <option value="cash">Cash back</option>
          <option value="points">Points / miles</option>
        </select>
      </Field>
      <Field label="Annual fee">
        <select className="select" value={filters.fee} onChange={(e) => onFilters({ ...filters, fee: e.target.value as ResultFilters['fee'] })}>
          <option value="any">Any</option>
          <option value="0">$0</option>
          <option value="under100">Under $100</option>
        </select>
      </Field>
      <Field label="Credit needed">
        <select className="select" value={filters.credit} onChange={(e) => onFilters({ ...filters, credit: e.target.value as ResultFilters['credit'] })}>
          <option value="any">Any</option>
          <option value="fair">Fair</option>
          <option value="good">Good</option>
          <option value="excellent">Excellent</option>
        </select>
      </Field>
      <Field label="Sort">
        <select className="select" value={sort} onChange={(e) => onSort(e.target.value as SortMode)}>
          <option value="match">Best match</option>
          <option value="rate">Highest category rate</option>
          <option value="fee">Lowest fee</option>
          <option value="welcome">Best welcome offer</option>
        </select>
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-ink-muted dark:text-ink-dark-muted">
      {label}
      {children}
    </label>
  );
}
