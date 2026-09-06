import type { CreditCard } from '../types';

const SIZES = {
  sm: { w: 'w-full max-w-[220px]', pad: 'p-3', name: 'text-sm', issuer: 'text-[9px]', network: 'text-[10px]', chip: 'w-6 h-[18px]', number: 'text-[10px] tracking-[0.14em]', gap: 'gap-2' },
  md: { w: 'w-full max-w-[280px]', pad: 'p-4', name: 'text-base', issuer: 'text-[10px]', network: 'text-[11px]', chip: 'w-7 h-5', number: 'text-xs tracking-[0.16em]', gap: 'gap-3' },
  lg: { w: 'w-full max-w-[340px]', pad: 'p-5', name: 'text-lg', issuer: 'text-xs', network: 'text-sm', chip: 'w-9 h-6', number: 'text-sm tracking-[0.18em]', gap: 'gap-4' },
} as const;

/** Perceptual luminance (0-255) used only to decide which way to darken/lighten the text scrims below — not a precision contrast calc. */
function luminance(hex: string): number {
  const n = hex.replace('#', '');
  const r = parseInt(n.substring(0, 2), 16);
  const g = parseInt(n.substring(2, 4), 16);
  const b = parseInt(n.substring(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000;
}

/** Stable, obviously-fake last-4 digits so every card face looks distinct without implying a real account. */
function pseudoLast4(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return String(1000 + (h % 9000));
}

/**
 * A stylized CSS credit-card face — illustrative art, never scraped issuer
 * imagery. Text always sits on its own light/dark scrim (independent of the
 * gradient underneath) so it stays legible no matter which colors a card
 * uses — the gradient is decorative, the scrim is what guarantees contrast.
 */
export default function CardArt({ card, size = 'md' }: { card: CreditCard; size?: keyof typeof SIZES }) {
  const s = SIZES[size];
  const lightText = luminance(card.art.fg) > 150;
  const scrimStrong = lightText ? 'rgba(0,0,0,0.62)' : 'rgba(255,255,255,0.68)';
  const scrimSoft = lightText ? 'rgba(0,0,0,0.32)' : 'rgba(255,255,255,0.4)';
  const last4 = pseudoLast4(card.id);

  return (
    <div
      className={`${s.w} aspect-[1.586] rounded-xl relative overflow-hidden shrink-0 shadow-[0_1px_2px_rgba(15,15,10,0.12),0_8px_20px_-10px_rgba(15,15,10,0.45)] ring-1 ring-inset ring-white/15`}
      style={{ background: `linear-gradient(135deg, ${card.art.from}, ${card.art.to})`, color: card.art.fg }}
      role="img"
      aria-label={`${card.name} card, ${card.issuer}, ${card.network} network`}
    >
      {/* Faint brushed-metal texture + a soft top-left sheen, purely decorative. */}
      <div
        className="absolute inset-0 opacity-[0.15] mix-blend-overlay"
        style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0px, #fff 1px, transparent 1px, transparent 3px)' }}
      />
      <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(130% 90% at 10% -10%, rgba(255,255,255,0.6), transparent 55%)' }} />

      {/* Scrims: guarantee text contrast regardless of the gradient colors above. */}
      <div className="absolute inset-x-0 top-0 h-[38%]" style={{ background: `linear-gradient(to bottom, ${scrimSoft}, transparent)` }} />
      <div className="absolute inset-x-0 bottom-0 h-[58%]" style={{ background: `linear-gradient(to top, ${scrimStrong}, transparent)` }} />

      <div className={`relative h-full flex flex-col justify-between ${s.pad}`}>
        <div className="flex items-start justify-between">
          <span className={`${s.issuer} font-sans font-bold uppercase tracking-[0.14em]`}>{card.issuer}</span>
          <ContactlessIcon className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        </div>

        <div className={`flex flex-col ${s.gap}`}>
          <div className="flex items-center gap-2.5">
            <ChipGlyph className={s.chip} />
            <span className={`${s.number} font-mono opacity-90`}>•••• {last4}</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <p className={`${s.name} font-display font-semibold leading-tight`}>{card.name}</p>
            <p className={`${s.network} font-sans font-semibold italic tracking-tight shrink-0 opacity-95`}>{card.network}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A generic gold EMV contact chip — the same on every card, like the real thing. */
function ChipGlyph({ className }: { className: string }) {
  return (
    <span
      className={`${className} rounded-[3px] shrink-0 ring-1 ring-black/20`}
      style={{
        background: 'linear-gradient(155deg, #f3dfa0, #c9a35a 45%, #f3dfa0 100%)',
        backgroundImage:
          'linear-gradient(155deg, #f3dfa0, #c9a35a 45%, #f3dfa0 100%), repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0 1px, transparent 1px 5px), repeating-linear-gradient(90deg, rgba(0,0,0,0.16) 0 1px, transparent 1px 7px)',
      }}
    />
  );
}

function ContactlessIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} opacity-80`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M8.5 8.5a6 6 0 0 1 0 8.5" />
      <path d="M11.8 5.2a10.4 10.4 0 0 1 0 15.1" opacity="0.75" />
      <path d="M15.1 2a14.9 14.9 0 0 1 0 21.5" opacity="0.5" />
    </svg>
  );
}
