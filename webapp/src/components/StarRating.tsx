export default function StarRating({ score, className = '' }: { score: number; className?: string }) {
  const stars = Array.from({ length: 5 }, (_, i) => clampFill(score - i));
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`Editor's rating: ${score} out of 5`}>
      {stars.map((fill, i) => (
        <span key={i} className="relative inline-block w-3.5 h-3.5 text-amber-500 dark:text-amber-300">
          <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 absolute inset-0 fill-line-strong dark:fill-line-dark-strong">
            <path d="M10 1.5l2.6 5.4 5.9.7-4.3 4.1 1.1 5.9L10 14.8l-5.3 2.8 1.1-5.9L1.5 7.6l5.9-.7L10 1.5z" />
          </svg>
          <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 fill-current">
              <path d="M10 1.5l2.6 5.4 5.9.7-4.3 4.1 1.1 5.9L10 14.8l-5.3 2.8 1.1-5.9L1.5 7.6l5.9-.7L10 1.5z" />
            </svg>
          </span>
        </span>
      ))}
    </span>
  );
}

function clampFill(n: number): number {
  return Math.max(0, Math.min(1, n));
}
