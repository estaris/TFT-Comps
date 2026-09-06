import type { Chip } from '../types';

const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Small, monochrome line glyphs for the eight Find chips — geometric primitives only. */
export default function Icon({ id, className = 'w-5 h-5' }: { id: Chip; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...common}>
      {GLYPHS[id]}
    </svg>
  );
}

const GLYPHS: Record<Chip, JSX.Element> = {
  top: (
    <path d="M12 3.5l2.1 4.6 5 .6-3.7 3.5 1 5-4.4-2.5-4.4 2.5 1-5-3.7-3.5 5-.6L12 3.5z" strokeLinejoin="round" />
  ),
  restaurants: (
    <g>
      <line x1="7" y1="3.5" x2="7" y2="10.5" />
      <line x1="9.5" y1="3.5" x2="9.5" y2="10.5" />
      <path d="M7 10.5c0 1.4 1.1 2.5 2.5 2.5v7.5" />
      <path d="M9.5 13c1.4 0 2.5-1.1 2.5-2.5V3.5" />
      <path d="M17 3.5c-1.4 0-2.5 1.6-2.5 4.2 0 2 .9 3.3 1.8 3.8v9" />
    </g>
  ),
  groceries: (
    <g>
      <path d="M8.5 8c0-2.5 1.5-4.5 3.5-4.5S15.5 5.5 15.5 8" />
      <path d="M5.5 8h13l-1.3 12.2a1.5 1.5 0 0 1-1.5 1.3H8.3a1.5 1.5 0 0 1-1.5-1.3L5.5 8z" />
      <line x1="9" y1="12" x2="9.6" y2="17.5" />
      <line x1="15" y1="12" x2="14.4" y2="17.5" />
    </g>
  ),
  gas: (
    <g>
      <rect x="4.5" y="5" width="9" height="15" rx="1" />
      <line x1="4.5" y1="10.5" x2="13.5" y2="10.5" />
      <path d="M13.5 9.5h2.2l2.8 2.8v5.7a1.5 1.5 0 0 1-3 0v-2.2h-2" />
      <circle cx="8" cy="15" r="1.6" />
    </g>
  ),
  transit: (
    <g>
      <rect x="4" y="5.5" width="16" height="11" rx="2.5" />
      <line x1="4" y1="10.5" x2="20" y2="10.5" />
      <line x1="12" y1="5.5" x2="12" y2="10.5" />
      <circle cx="7.5" cy="19" r="1.4" />
      <circle cx="16.5" cy="19" r="1.4" />
      <line x1="7.5" y1="17.5" x2="7.5" y2="16.5" />
      <line x1="16.5" y1="17.5" x2="16.5" y2="16.5" />
    </g>
  ),
  hotels: (
    <g>
      <path d="M4 19v-8.5A1.5 1.5 0 0 1 5.5 9H11a1.5 1.5 0 0 1 1.5 1.5V13" />
      <path d="M4 13h15.5A1.5 1.5 0 0 1 21 14.5V19" />
      <circle cx="7.5" cy="12" r="1.1" />
      <line x1="4" y1="19" x2="4" y2="21" />
      <line x1="21" y1="19" x2="21" y2="21" />
    </g>
  ),
  airlines: <path d="M3.5 12.5L20.5 4.5 13 12.5 20.5 20.5 3.5 12.5z" strokeLinejoin="round" />,
  fitness: (
    <g>
      <rect x="3" y="9.5" width="3" height="5" rx="0.8" />
      <rect x="18" y="9.5" width="3" height="5" rx="0.8" />
      <line x1="6" y1="12" x2="18" y2="12" />
      <rect x="8" y="8" width="2.2" height="8" rx="0.6" />
      <rect x="13.8" y="8" width="2.2" height="8" rx="0.6" />
    </g>
  ),
};
