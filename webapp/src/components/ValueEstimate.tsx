import { fmtMoney } from '../lib/format';

export default function ValueEstimate({
  label,
  value,
  onChange,
  resultLabel,
  resultValue,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  resultLabel: string;
  resultValue: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl border border-dashed border-line-strong dark:border-line-dark-strong px-4 py-3">
      <label className="flex items-center gap-2 text-sm text-ink-muted dark:text-ink-dark-muted">
        {label}
        <span className="inline-flex items-center gap-1 rounded-md border border-line-strong dark:border-line-dark-strong bg-white dark:bg-paper-dark-alt px-2 py-1">
          <span className="font-mono text-xs text-ink-faint dark:text-ink-dark-faint">$</span>
          <input
            type="number"
            min={0}
            step={100}
            value={value}
            onChange={(e) => {
              const n = parseFloat(e.target.value);
              onChange(Number.isFinite(n) && n >= 0 ? n : 0);
            }}
            className="w-20 bg-transparent font-mono text-sm tabular focus:outline-none"
          />
          <span className="text-xs text-ink-faint dark:text-ink-dark-faint">/yr</span>
        </span>
      </label>
      <p className="text-sm">
        {resultLabel} <strong className="font-mono tabular text-base">{fmtMoney(resultValue)}</strong>
      </p>
    </div>
  );
}
