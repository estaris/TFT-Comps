import { Link } from 'react-router-dom';
import type { CreditCard, SpendCategory } from '../types';
import { CATEGORY_LABEL, SPEND_CATEGORIES } from '../types';
import { describeRate, effectiveRate, fmtMoney, welcomeOfferSummary } from '../lib/format';
import { scoreForTop } from '../lib/scoring';
import { useCompare } from '../context/CompareContext';
import CardArt from './CardArt';

type Direction = 'higher' | 'lower' | 'none';

interface Row {
  label: string;
  values: string[];
  winnerIndex: number | null; // null = no highlight (tie, or not comparable)
  emphasize: boolean; // false when every card reads identically
}

function buildRows(cards: CreditCard[]): Row[] {
  const top = scoreForTop(cards);
  const year1ByCard = new Map(top.map((t) => [t.card.id, t.year1Value]));

  const rows: Row[] = [];

  const pushRow = (label: string, raw: (number | string | boolean)[], display: string[], direction: Direction) => {
    const allEqual = raw.every((r) => r === raw[0]);
    let winnerIndex: number | null = null;
    if (!allEqual && direction !== 'none') {
      const nums = raw as number[];
      const best = direction === 'higher' ? Math.max(...nums) : Math.min(...nums);
      const idx = nums.indexOf(best);
      // Only highlight when the numeric comparison is meaningful (not booleans-as-strings).
      if (typeof raw[0] === 'number') winnerIndex = idx;
    }
    rows.push({ label, values: display, winnerIndex, emphasize: !allEqual });
  };

  pushRow(
    'Best for',
    cards.map((c) => c.categories.filter((cat) => cat !== 'top').join(',')),
    cards.map((c) => c.categories.filter((cat) => cat !== 'top').map((cat) => CATEGORY_LABEL[cat as SpendCategory]).slice(0, 3).join(', ') || '—'),
    'none',
  );

  pushRow('Annual fee', cards.map((c) => c.annualFee), cards.map((c) => (c.annualFee === 0 ? 'No annual fee' : fmtMoney(c.annualFee))), 'lower');

  pushRow(
    'Welcome offer',
    cards.map((c) => c.welcomeOffer.estValue),
    cards.map((c) => welcomeOfferSummary(c)),
    'higher',
  );

  for (const cat of SPEND_CATEGORIES) {
    pushRow(
      `Earn: ${CATEGORY_LABEL[cat]}`,
      cards.map((c) => effectiveRate((c.earnRates[cat] ?? c.earnRates.other).rate, c)),
      cards.map((c) => describeRate(c.earnRates[cat] ?? c.earnRates.other, c)),
      'higher',
    );
  }
  pushRow(
    'Earn: everything else',
    cards.map((c) => effectiveRate(c.earnRates.other.rate, c)),
    cards.map((c) => describeRate(c.earnRates.other, c)),
    'higher',
  );

  pushRow(
    'Foreign transaction fee',
    cards.map((c) => (c.foreignTransactionFee ? 1 : 0)),
    cards.map((c) => (c.foreignTransactionFee ? 'Yes, ~3%' : 'None')),
    'lower',
  );

  if (cards.some((c) => c.introApr)) {
    pushRow('Intro APR', cards.map((c) => (c.introApr ? 1 : 0)), cards.map((c) => c.introApr?.purchases ?? c.introApr?.transfers ?? 'None'), 'none');
  }

  const creditRank = { fair: 0, good: 1, excellent: 2 } as const;
  pushRow('Recommended credit', cards.map((c) => creditRank[c.recommendedCredit]), cards.map((c) => capitalize(c.recommendedCredit)), 'lower');

  pushRow(
    'Est. year-1 value (typical everyday spend)',
    cards.map((c) => year1ByCard.get(c.id) ?? 0),
    cards.map((c) => fmtMoney(year1ByCard.get(c.id) ?? 0)),
    'higher',
  );

  pushRow(
    'Caps / gotchas',
    cards.map((c) => gotchas(c).join('|')),
    cards.map((c) => (gotchas(c).length ? gotchas(c).join('; ') : 'None notable')),
    'none',
  );

  return rows;
}

function gotchas(card: CreditCard): string[] {
  const notes = new Set<string>();
  for (const cat of [...SPEND_CATEGORIES, 'other' as const]) {
    const entry = card.earnRates[cat];
    if (entry.rotating) notes.add('Rotating categories require activation');
    else if (entry.choice) notes.add('Only your top category earns the bonus');
    else if (entry.capNote) notes.add(entry.capNote);
  }
  return Array.from(notes).slice(0, 3);
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function CompareTable({ cards }: { cards: CreditCard[] }) {
  const { remove } = useCompare();
  const rows = buildRows(cards);

  return (
    <div className="pb-24">
      {/* Desktop / tablet: grid table */}
      <div className="hidden md:block rounded-2xl border border-line dark:border-line-dark overflow-hidden">
        <div className="grid" style={{ gridTemplateColumns: `220px repeat(${cards.length}, 1fr)` }}>
          <div className="p-4 bg-paper-alt dark:bg-paper-dark" />
          {cards.map((card) => (
            <div key={card.id} className="p-4 bg-paper-alt dark:bg-paper-dark flex flex-col items-center gap-2 border-l border-line dark:border-line-dark">
              <CardArt card={card} size="sm" />
              <p className="font-display font-semibold text-sm text-center">{card.name}</p>
              <button type="button" onClick={() => remove(card.id)} className="text-xs text-ink-faint hover:text-warn">
                Remove
              </button>
            </div>
          ))}

          {rows.map((row, i) => (
            <FragmentRow key={row.label} row={row} cardsCount={cards.length} striped={i % 2 === 1} />
          ))}
        </div>
      </div>

      {/* Mobile: stacked sections, one per card */}
      <div className="md:hidden space-y-5">
        {cards.map((card, ci) => (
          <div key={card.id} className="rounded-2xl border border-line dark:border-line-dark overflow-hidden">
            <div className="p-4 bg-paper-alt dark:bg-paper-dark flex items-center gap-3">
              <CardArt card={card} size="sm" />
              <div className="flex-1">
                <p className="font-display font-semibold">{card.name}</p>
                <p className="text-xs text-ink-muted dark:text-ink-dark-muted">{card.issuer}</p>
              </div>
              <button type="button" onClick={() => remove(card.id)} className="text-xs text-ink-faint hover:text-warn shrink-0">
                Remove
              </button>
            </div>
            <dl className="divide-y divide-line dark:divide-line-dark">
              {rows.map((row) => (
                <div key={row.label} className={`flex justify-between gap-4 px-4 py-2.5 text-sm ${row.winnerIndex === ci ? 'bg-amber-50 dark:bg-amber-500/10' : ''} ${!row.emphasize ? 'opacity-60' : ''}`}>
                  <dt className="text-ink-muted dark:text-ink-dark-muted shrink-0 w-[46%]">{row.label}</dt>
                  <dd className={`text-right ${row.winnerIndex === ci ? 'font-semibold text-amber-600 dark:text-amber-300' : ''}`}>{row.values[ci]}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      {/* Sticky CTA row */}
      <div className="fixed bottom-0 inset-x-0 z-40 border-t border-line dark:border-line-dark bg-white/95 dark:bg-paper-dark-alt/95 backdrop-blur">
        <div className="max-w-content mx-auto px-4 sm:px-5 py-3 grid gap-3" style={{ gridTemplateColumns: `1fr repeat(${cards.length}, minmax(0,1fr))` }}>
          <span className="hidden md:block" />
          {cards.map((card) => (
            <Link
              key={card.id}
              to={`/card/${card.slug}`}
              className="text-center rounded-full bg-amber-500 text-white text-sm font-semibold px-3 py-2 hover:bg-amber-600 transition-colors"
            >
              View {card.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function FragmentRow({ row, cardsCount, striped }: { row: Row; cardsCount: number; striped: boolean }) {
  return (
    <>
      <div className={`p-3.5 text-sm font-medium border-t border-line dark:border-line-dark ${striped ? 'bg-paper-alt/50 dark:bg-paper-dark/50' : ''} ${!row.emphasize ? 'opacity-60' : ''}`}>{row.label}</div>
      {Array.from({ length: cardsCount }, (_, i) => (
        <div
          key={i}
          className={`p-3.5 text-sm border-t border-l border-line dark:border-line-dark text-center ${striped ? 'bg-paper-alt/50 dark:bg-paper-dark/50' : ''} ${
            row.winnerIndex === i ? 'bg-amber-50 dark:bg-amber-500/10 font-semibold text-amber-600 dark:text-amber-300' : !row.emphasize ? 'opacity-60' : ''
          }`}
        >
          {row.values[i]}
        </div>
      ))}
    </>
  );
}
