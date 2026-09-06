// ---------------------------------------------------------------------------
// Credit Card Recommender — rendering & scoring logic.
// Pure vanilla JS, no build step. Depends on CARDS/CATEGORIES/POINT_VALUES/
// ISSUER_RULES from data.js (loaded before this file).
// ---------------------------------------------------------------------------

const state = {
  tab: 'category',
  selectedCategories: new Set(['dining']),
  monthlySpend: 500,
  churn: {
    noFeeOnly: false,
    includeBusiness: true,
    sortBy: 'value', // 'value' | 'fee' | 'spend'
  },
};

// -- Rate math --------------------------------------------------------------

/** Convert a category rate entry into a comparable cash-back-equivalent %. */
function effectivePct(entry) {
  if (!entry) return 0;
  if (entry.type === 'pct') return entry.value;
  if (entry.type === 'multiplier') return entry.value * (POINT_VALUES[entry.program] ?? 1);
  return 0;
}

function fmtPct(n) {
  return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}%`;
}

function fmtMoney(n) {
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

/** Human-readable rate string, e.g. "4x MR (~8% back)" or "3% cash back". */
function describeRate(entry) {
  if (!entry) return '—';
  const pct = effectivePct(entry);
  if (entry.type === 'pct') return `${fmtPct(entry.value)} cash back`;
  return `${entry.value}x ${entry.program} (~${fmtPct(pct)} back)`;
}

/** Best category entry a card offers for a given category id, falling back to `everyday`. */
function rateFor(card, categoryId) {
  return card.categories[categoryId] || card.categories.everyday;
}

/**
 * Score a card against the user's selected categories: average effective %
 * across those categories (falling back to the card's everyday rate for any
 * category it doesn't specially bonus), plus a per-category breakdown for
 * display and an estimated annual $ value at the user's stated spend.
 */
function scoreCardForCategories(card, categoryIds, monthlySpend) {
  const breakdown = categoryIds.map((catId) => {
    const entry = rateFor(card, catId);
    return { catId, entry, pct: effectivePct(entry), usedFallback: !card.categories[catId] };
  });
  const avgPct = breakdown.reduce((sum, b) => sum + b.pct, 0) / (breakdown.length || 1);
  const annualEstimate = (avgPct / 100) * monthlySpend * 12 * categoryIds.length;
  return { card, breakdown, avgPct, annualEstimate };
}

// -- Category tab -------------------------------------------------------

function renderCategoryChips() {
  const el = document.getElementById('category-chips');
  el.innerHTML = CATEGORIES.map((c) => {
    const active = state.selectedCategories.has(c.id);
    return `<button type="button" class="chip${active ? ' chip--active' : ''}" data-category="${c.id}">
      <span class="chip__icon">${c.icon}</span>${c.label}
    </button>`;
  }).join('');
}

function renderCategoryResults() {
  const container = document.getElementById('category-results');
  const catIds = [...state.selectedCategories];

  if (catIds.length === 0) {
    container.innerHTML = `<p class="empty-state">Pick at least one spending category above to see recommendations.</p>`;
    return;
  }

  const ranked = CARDS
    .map((card) => scoreCardForCategories(card, catIds, state.monthlySpend))
    .sort((a, b) => b.avgPct - a.avgPct || a.card.annualFee - b.card.annualFee);

  container.innerHTML = ranked.map((result, i) => renderCategoryCard(result, i)).join('');
}

function renderCategoryCard(result, rank) {
  const { card, breakdown, avgPct, annualEstimate } = result;
  const rateRows = breakdown.map((b) => {
    const cat = CATEGORIES.find((c) => c.id === b.catId);
    const flags = [];
    if (b.entry.rotating) flags.push('<span class="flag">rotating, activation required</span>');
    if (b.entry.choice) flags.push('<span class="flag">choice category</span>');
    if (b.usedFallback) flags.push('<span class="flag flag--fallback">no bonus here — base rate</span>');
    return `<div class="rate-row">
      <span class="rate-row__cat">${cat.icon} ${cat.label}</span>
      <span class="rate-row__rate">${describeRate(b.entry)}</span>
      ${flags.length ? `<span class="rate-row__flags">${flags.join('')}</span>` : ''}
      ${b.entry.note ? `<span class="rate-row__note">${b.entry.note}</span>` : ''}
    </div>`;
  }).join('');

  return `<article class="entry${rank < 3 ? ' entry--top' : ''}">
    <div class="entry__rank mono">No. ${String(rank + 1).padStart(2, '0')}</div>
    <div class="entry__main">
      <header class="entry__head">
        <div>
          <h3>${card.name}</h3>
          <p class="entry__meta">${card.issuer} &middot; ${card.annualFee === 0 ? 'No annual fee' : fmtMoney(card.annualFee) + '/yr'}</p>
        </div>
        <div class="entry__score">
          <span class="entry__score-value mono">${fmtPct(avgPct)}</span>
          <span class="entry__score-label">avg. return</span>
        </div>
      </header>
      <p class="entry__blurb">${card.blurb}</p>
      <div class="rate-table">${rateRows}</div>
      <footer class="entry__foot">
        <span>On ${fmtMoney(state.monthlySpend)}/mo here: <strong>${fmtMoney(annualEstimate)}/yr</strong></span>
        <span class="entry__bonus">Sign-up: ${describeBonus(card.signupBonus)}</span>
      </footer>
    </div>
  </article>`;
}

// -- Churning tab ---------------------------------------------------------

function describeBonus(bonus) {
  if (bonus.type === 'cash') return `${fmtMoney(bonus.amount)} after $${bonus.spend.toLocaleString()} spend in ${bonus.months} mo`;
  if (bonus.type === 'match') return bonus.notes;
  const unit = bonus.type === 'miles' ? 'miles' : 'points';
  return `${bonus.amount.toLocaleString()} ${unit} after $${bonus.spend.toLocaleString()} spend in ${bonus.months} mo`;
}

function renderChurnResults() {
  const container = document.getElementById('churn-results');
  let cards = CARDS.filter((c) => {
    if (state.churn.noFeeOnly && c.annualFee > 0) return false;
    if (!state.churn.includeBusiness && c.tags.includes('business')) return false;
    return true;
  });

  const sortBy = state.churn.sortBy;
  cards = cards.slice().sort((a, b) => {
    if (sortBy === 'fee') return a.annualFee - b.annualFee;
    if (sortBy === 'spend') return (a.signupBonus.spend ?? 0) - (b.signupBonus.spend ?? 0);
    return b.signupBonus.estValue - a.signupBonus.estValue; // 'value'
  });

  if (cards.length === 0) {
    container.innerHTML = `<p class="empty-state">No cards match these filters.</p>`;
    return;
  }

  container.innerHTML = cards.map((card, i) => renderChurnCard(card, i)).join('');
}

function renderChurnCard(card, rank) {
  const bonus = card.signupBonus;
  const rule = ISSUER_RULES[card.issuer];
  return `<article class="entry${rank < 3 ? ' entry--top' : ''}">
    <div class="entry__rank mono">No. ${String(rank + 1).padStart(2, '0')}</div>
    <div class="entry__main">
      <header class="entry__head">
        <div>
          <h3>${card.name}</h3>
          <p class="entry__meta">${card.issuer} &middot; ${card.annualFee === 0 ? 'No annual fee' : fmtMoney(card.annualFee) + '/yr'}${card.tags.includes('business') ? ' &middot; Business' : ''}</p>
        </div>
        <div class="entry__score">
          <span class="entry__score-value mono">${bonus.estValue != null ? '~' + fmtMoney(bonus.estValue) : '?'}</span>
          <span class="entry__score-label">est. value</span>
        </div>
      </header>
      <p class="entry__blurb">${card.blurb}</p>
      <div class="bonus-detail">
        <p><strong class="mono">${describeBonus(bonus)}</strong></p>
        ${bonus.extra ? `<p class="bonus-detail__extra">${bonus.extra}</p>` : ''}
      </div>
      ${rule ? `<p class="issuer-rule"><strong>${card.issuer} eligibility —</strong> ${rule}</p>` : ''}
    </div>
  </article>`;
}

// -- Wiring -----------------------------------------------------------------

function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('tab-btn--active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.hidden = panel.dataset.tabPanel !== tab;
  });
}

function init() {
  renderCategoryChips();

  document.getElementById('category-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    const id = btn.dataset.category;
    if (state.selectedCategories.has(id)) state.selectedCategories.delete(id);
    else state.selectedCategories.add(id);
    renderCategoryChips();
    renderCategoryResults();
  });

  const spendInput = document.getElementById('monthly-spend');
  spendInput.value = state.monthlySpend;
  spendInput.addEventListener('input', () => {
    const v = parseFloat(spendInput.value);
    state.monthlySpend = Number.isFinite(v) && v >= 0 ? v : 0;
    renderCategoryResults();
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('churn-no-fee').addEventListener('change', (e) => {
    state.churn.noFeeOnly = e.target.checked;
    renderChurnResults();
  });
  document.getElementById('churn-include-business').addEventListener('change', (e) => {
    state.churn.includeBusiness = e.target.checked;
    renderChurnResults();
  });
  document.getElementById('churn-sort').addEventListener('change', (e) => {
    state.churn.sortBy = e.target.value;
    renderChurnResults();
  });

  renderCategoryResults();
  renderChurnResults();
}

document.addEventListener('DOMContentLoaded', init);
