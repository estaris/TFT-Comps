import type { CreditCard } from '../types';

const SIZES = {
  sm: { w: 'w-full max-w-[220px]', pad: 'p-3.5', name: 'text-sm', issuer: 'text-[9px]', network: 'text-[9px]' },
  md: { w: 'w-full max-w-[280px]', pad: 'p-4', name: 'text-base', issuer: 'text-[10px]', network: 'text-[10px]' },
  lg: { w: 'w-full max-w-[340px]', pad: 'p-5', name: 'text-lg', issuer: 'text-xs', network: 'text-xs' },
} as const;

/** A stylized CSS credit-card face — illustrative art, never scraped issuer imagery. */
export default function CardArt({ card, size = 'md' }: { card: CreditCard; size?: keyof typeof SIZES }) {
  const s = SIZES[size];
  return (
    <div
      className={`${s.w} aspect-[1.586] rounded-xl shadow-sm relative overflow-hidden shrink-0 ring-1 ring-black/10`}
      style={{ background: `linear-gradient(135deg, ${card.art.from}, ${card.art.to})`, color: card.art.fg }}
      role="img"
      aria-label={`${card.name} card, ${card.issuer}, ${card.network} network`}
    >
      <div className="absolute inset-0 opacity-25" style={{ background: 'radial-gradient(120% 90% at 15% 0%, rgba(255,255,255,0.55), transparent 55%)' }} />
      <div className={`relative h-full flex flex-col justify-between ${s.pad}`}>
        <div className="flex items-start justify-between">
          <span className={`${s.issuer} font-sans font-semibold uppercase tracking-[0.12em] opacity-80`}>{card.issuer}</span>
          <span className="w-6 h-4.5 rounded-[3px] opacity-70" style={{ background: 'currentColor', height: '0.85rem', width: '1.15rem' }} />
        </div>
        <div>
          <p className={`${s.name} font-display font-semibold leading-tight`}>{card.name}</p>
          <p className={`${s.network} font-sans uppercase tracking-[0.14em] opacity-70 mt-1`}>{card.network}</p>
        </div>
      </div>
    </div>
  );
}
