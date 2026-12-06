(async function () {
  'use strict';

  // The standalone preview inlines data and both pages into one document; the
  // hosted site has one HTML file per page and fetches its JSON.
  const bundle = window.__ROLLDOWN__ || null;

  async function loadData() {
    if (bundle) return bundle;
    const [stats, assets] = await Promise.all([
      fetch('data/stats.json').then((r) => {
        if (!r.ok) throw new Error(`stats.json: ${r.status}`);
        return r.json();
      }),
      fetch('data/assets.json')
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
    ]);
    return { stats, assets };
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  let stats;
  let assets;
  try {
    ({ stats, assets } = await loadData());
  } catch (err) {
    document.querySelector('main section').insertAdjacentHTML(
      'beforeend',
      `<p class="empty">No data yet. Run <code>npm run refresh</code> to pull matches, then reload. (${esc(err.message)})</p>`
    );
    return;
  }

  const TOP_N = 10;
  const LINES_PAGE = 24;
  const TYPE_LABELS = { all: 'All', emblem: 'Emblems', artifact: 'Artifacts' };
  const compsById = new Map(stats.comps.map((c) => [c.id, c]));
  const minGames = Math.max(15, Math.round(stats.sample.boards * 0.01));

  const state = {
    page: document.body.dataset.page || 'comps',
    expanded: new Set(),
    pinned: null,
    lineType: 'all',
    lineItem: 'all',
    lineComp: null,
    lineSort: 'lift',
    lineLimit: LINES_PAGE,
  };

  // ---------- helpers ----------
  const pct = (x) => `${Math.round(x * 100)}%`;
  const fixed = (x, d = 2) => Number(x).toFixed(d);

  function name(kind, id) {
    return assets[kind]?.[id]?.name || stats.labels[id] || id;
  }
  function initials(text) {
    return text
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
  function icon(kind, id) {
    const src = assets[kind]?.[id]?.icon;
    return src
      ? `<img class="icon" src="${src}" alt="" loading="lazy">`
      : `<span class="fallback" aria-hidden="true">${esc(initials(name(kind, id)))}</span>`;
  }
  function costOf(id) {
    return assets.units?.[id]?.cost || stats.units[id]?.cost || 1;
  }
  function portrait(id) {
    return `<div class="portrait cost-${costOf(id)}" title="${esc(name('units', id))}">${icon('units', id)}</div>`;
  }
  function itemIcon(id) {
    return `<span class="item-icon" title="${esc(name('items', id))}">${icon('items', id)}</span>`;
  }
  function stars(avgStar) {
    if (avgStar >= 2.5) return '★★★';
    if (avgStar >= 1.6) return '★★';
    return '';
  }
  function traitChip(t) {
    const bp = stats.breakpoints[t.id]?.[t.tier];
    const img = assets.traits?.[t.id]?.icon ? `<img src="${assets.traits[t.id].icon}" alt="">` : '';
    return `<span class="trait s${Math.min(4, Math.max(1, t.style))}" title="On ${pct(t.rate)} of boards"><span class="hex">${img}</span>${esc(`${bp ? `${bp} ` : ''}${name('traits', t.id)}`)}</span>`;
  }

  // "<signature trait> <main carry>", disambiguated when two comps collide.
  const compNames = new Map();
  {
    const taken = new Map();
    for (const c of stats.comps) {
      const { trait, carries, fallbackUnit } = c.nameParts;
      const carry = carries[0] || fallbackUnit;
      let label = [trait && name('traits', trait), carry && name('units', carry)].filter(Boolean).join(' ') || 'Flex board';
      if (taken.has(label) && carries[1]) label = `${label} & ${name('units', carries[1])}`;
      const n = (taken.get(label) || 0) + 1;
      taken.set(label, n);
      compNames.set(c.id, n > 1 ? `${label} (${n})` : label);
    }
  }
  const compName = (id) => compNames.get(id);

  const linesByComp = new Map();
  for (const l of stats.lines) linesByComp.set(l.compId, (linesByComp.get(l.compId) || 0) + 1);

  function placementClass(avg) {
    if (avg <= 4.2) return 'good';
    if (avg >= 4.8) return 'bad';
    return '';
  }
  function deltaChip(delta) {
    const cls = delta <= -0.15 ? 'good' : delta >= 0.15 ? 'bad' : 'flat';
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
    return `<span class="delta ${cls}">${sign}${fixed(Math.abs(delta))}</span>`;
  }
  function timeAgo(iso) {
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 60) return `${Math.max(1, mins)} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 48) return `${hrs} h ago`;
    return `${Math.round(hrs / 24)} days ago`;
  }

  // ---------- navigation ----------
  function pageUrl(page, hash = '') {
    return `${page === 'lines' ? 'lines.html' : 'index.html'}${hash}`;
  }
  function goToComp(compId) {
    if (bundle) {
      state.pinned = compId;
      state.expanded.add(compId);
      showPage('comps');
      document.getElementById(`comp-${compId}`)?.scrollIntoView({ block: 'start' });
    } else {
      location.href = pageUrl('comps', `#${compId}`);
    }
  }
  function goToLines(compId) {
    if (bundle) {
      Object.assign(state, { lineComp: compId, lineType: 'all', lineItem: 'all', lineLimit: LINES_PAGE });
      showPage('lines');
    } else {
      location.href = pageUrl('lines', `#comp=${compId}`);
    }
  }
  function showPage(page) {
    state.page = page;
    document.querySelectorAll('[data-section]').forEach((s) => (s.hidden = s.dataset.section !== page));
    document.querySelectorAll('.nav a').forEach((a) =>
      a.dataset.page === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
    );
    document.querySelectorAll('[data-notes]').forEach((n) => (n.hidden = n.dataset.notes !== page));
    if (page === 'comps') renderComps();
    else renderLines();
    window.scrollTo({ top: 0 });
  }

  // ---------- meta strip ----------
  function renderMeta() {
    const s = stats.sample;
    const tiers = s.tierCounts ? Object.keys(s.tierCounts).map((t) => t[0] + t.slice(1).toLowerCase()) : [];
    const tierText = tiers.length > 1 ? `${tiers[0]}–${tiers[tiers.length - 1]}` : tiers[0] || '';
    // Match data doesn't always carry a readable version; Data Dragon's
    // current release shares the live patch number.
    const patch = stats.patch || assets.ddragonVersion?.split('.').slice(0, 2).join('.');
    const parts = [
      patch ? `Patch <b>${esc(patch)}</b>` : null,
      `Set <b>${esc(stats.setNumber)}</b>`,
      `<b>${esc(stats.platform)}</b>`,
      `<b>${s.matches.toLocaleString()}</b> games · ${s.boards.toLocaleString()} boards`,
      s.players ? `top <b>${s.players}</b> players${tierText ? ` (${esc(tierText)})` : ''}` : null,
      `updated <b title="${esc(stats.generatedAt)}">${timeAgo(stats.generatedAt)}</b>`,
    ];
    document.getElementById('meta').innerHTML = parts.filter(Boolean).map((p) => `<span>${p}</span>`).join('');
  }

  // ---------- best comps ----------
  function bestComps() {
    return stats.comps
      .filter((c) => c.games >= minGames)
      .sort((a, b) => a.adjustedPlacement - b.adjustedPlacement)
      .slice(0, TOP_N);
  }

  function boardHtml(comp) {
    const builds = new Map(comp.itemization.map((it) => [it.unitId, (it.bestBuild || it.coreBuild)?.items || []]));
    return comp.units
      .map((u) => {
        const items = builds.get(u.id) || [];
        return `<div class="unit${u.isCarry ? ' carry' : ''}">
          <span class="stars" aria-label="${fixed(u.avgStar, 1)} average stars">${stars(u.avgStar)}</span>
          ${portrait(u.id)}
          <span class="uname">${esc(name('units', u.id))}</span>
          ${items.length ? `<span class="unit-items">${items.map(itemIcon).join('')}</span>` : ''}
        </div>`;
      })
      .join('');
  }

  function buildBox(build, label, isBest, sub) {
    return `<div class="build${isBest ? ' best' : ''}">
      <span class="label">${label}</span>
      <div class="row">${build.items.map(itemIcon).join('')}</div>
      <span class="sub">${sub}</span>
    </div>`;
  }

  function carryPanel(it) {
    const same = it.bestBuild && it.coreBuild && it.bestBuild.items.join() === it.coreBuild.items.join();
    const boxes = [];
    if (it.bestBuild) {
      boxes.push(
        buildBox(it.bestBuild, same ? 'Best &amp; most common' : 'Best build', true,
          `<b>${fixed(it.bestBuild.avgPlacement)}</b> avg · ${it.bestBuild.games} games`)
      );
    }
    if (it.coreBuild && !same) {
      boxes.push(
        buildBox(it.coreBuild, 'Most common', false,
          `<b>${pct(it.coreBuild.share)}</b> of games · ${fixed(it.coreBuild.avgPlacement)} avg`)
      );
    }
    const rows = it.items
      .map(
        (i) => `<tr>
          <td><span class="item-cell">${itemIcon(i.id)}<span>${esc(name('items', i.id))}</span></span></td>
          <td><div class="built"><div class="bar" aria-hidden="true"><i style="width:${Math.round(i.rate * 100)}%"></i></div><span>${pct(i.rate)}</span></div></td>
          <td class="num">${fixed(i.avgPlacement)}</td>
          <td class="num">${deltaChip(i.delta)}</td>
        </tr>`
      )
      .join('');
    return `<div class="carry-panel">
      <div class="carry-head">${portrait(it.unitId)}<div><h4>${esc(name('units', it.unitId))}</h4><p>${it.games} games · ${fixed(it.avgPlacement)} avg place</p></div></div>
      ${boxes.length ? `<div class="builds">${boxes.join('')}</div>` : ''}
      <div class="table-scroll"><table class="item-table">
        <thead><tr><th>Item</th><th class="num">Built</th><th class="num">Avg</th><th class="num" title="Average placement when built minus when not built (negative is better)">Δ</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </div>`;
  }

  function compCard(comp, rankLabel) {
    const open = state.expanded.has(comp.id);
    const nLines = linesByComp.get(comp.id) || 0;
    return `<article class="comp" id="comp-${comp.id}">
      <div class="comp-main">
        <div class="comp-rank"><span class="num">${rankLabel}</span><span class="tier-badge tier-${comp.tier}" title="Tier ${comp.tier}">${comp.tier}</span></div>
        <div class="comp-head">
          <div class="comp-title"><h3>${esc(compName(comp.id))}</h3>${comp.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          <div class="traits">${comp.traits.slice(0, 6).map(traitChip).join('')}</div>
        </div>
        <div class="comp-stats">
          <div class="stat ${placementClass(comp.avgPlacement)}"><span class="v">${fixed(comp.avgPlacement)}</span><span class="k">Avg place</span></div>
          <div class="stat"><span class="v">${pct(comp.top4Rate)}</span><span class="k">Top 4</span></div>
          <div class="stat"><span class="v">${pct(comp.winRate)}</span><span class="k">Win</span></div>
          <div class="stat"><span class="v">${comp.games}</span><span class="k">Games · ${(comp.playRate * 100).toFixed(1)}%</span></div>
        </div>
        <div class="comp-board"><div class="board">${boardHtml(comp)}</div></div>
      </div>
      <div class="comp-foot">
        ${comp.itemization.length
          ? `<button class="expand" data-toggle="${comp.id}" aria-expanded="${open}" aria-controls="items-${comp.id}">Item builds <span class="chev" aria-hidden="true">▾</span></button>`
          : '<span style="color:var(--muted)">Not enough games for item stats</span>'}
        ${nLines
          ? `<button class="linkish" data-goto-lines="${comp.id}">${nLines} emblem &amp; artifact line${nLines > 1 ? 's' : ''} →</button>`
          : '<span style="color:var(--muted)">No emblem or artifact lines yet</span>'}
      </div>
      <div class="itemization" id="items-${comp.id}"${open ? '' : ' hidden'}>${open ? comp.itemization.map(carryPanel).join('') : ''}</div>
    </article>`;
  }

  function renderComps() {
    document.getElementById('comps-hint').textContent =
      `The ${TOP_N} comps with the lowest average placement on the current patch, adjusted for sample size (at least ${minGames} games each).`;
    const list = bestComps();
    if (!state.expanded.size && list[0]) state.expanded.add(list[0].id);

    let html = '';
    if (state.pinned && !list.some((c) => c.id === state.pinned) && compsById.has(state.pinned)) {
      html += `<div class="toolbar" style="margin:0"><span class="tag">Linked comp · not in the top ${TOP_N}</span><button class="linkish" data-unpin>Hide</button></div>`;
      html += compCard(compsById.get(state.pinned), '—');
    }
    html += list.length ? list.map((c, i) => compCard(c, `#${i + 1}`)).join('') : '<p class="empty">No comps have enough games yet.</p>';
    document.getElementById('comp-list').innerHTML = html;
  }

  // ---------- conditional lines ----------
  function track(withAvg, withoutAvg) {
    const pos = (p) => `${((Math.min(8, Math.max(1, p)) - 1) / 7) * 100}%`;
    const lo = Math.min(withAvg, withoutAvg);
    const hi = Math.max(withAvg, withoutAvg);
    const ticks = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<span class="tick" style="left:${pos(n)}">${n}</span>`).join('');
    return `<div class="track" role="img" aria-label="Average placement ${fixed(withAvg)} with, ${fixed(withoutAvg)} without">
      <span class="rail"></span>${ticks}
      <span class="span" style="left:${pos(lo)};width:calc(${pos(hi)} - ${pos(lo)})"></span>
      <span class="dot without" style="left:${pos(withoutAvg)}"></span>
      <span class="dot with" style="left:${pos(withAvg)}"></span>
    </div>`;
  }

  function lineCard(l) {
    const comp = compsById.get(l.compId);
    const carries = comp.itemization.map((it) => it.unitId).slice(0, 3);
    const swaps = [];
    if (l.adds.length) swaps.push(`<span class="grp"><span class="plus">+ Add</span>${l.adds.map(portrait).join('')}</span>`);
    if (l.drops.length) swaps.push(`<span class="grp"><span class="minus">− Cut</span>${l.drops.map(portrait).join('')}</span>`);
    return `<article class="line-card">
      <div class="cond">
        <div class="cond-icon">${icon('items', l.id)}</div>
        <div><span class="if">${l.type === 'artifact' ? 'If you get artifact' : 'If you have'}</span><h3>${esc(name('items', l.id))}</h3></div>
      </div>
      <div class="then">
        <span class="arrow" aria-hidden="true">→</span>
        <div><span class="play">Play</span><br><button class="linkish" data-goto-comp="${comp.id}">${esc(compName(comp.id))}</button></div>
        <div class="mini-board">${carries.map(portrait).join('')}</div>
      </div>
      ${l.holder ? `<div class="holder">Usually on ${portrait(l.holder.id)}<b>${esc(name('units', l.holder.id))}</b> · ${pct(l.holder.share)} of these games</div>` : ''}
      <div class="line-stats">
        <span class="lift" title="Adjusted for sample size">▲ ${fixed(l.lift)} places better</span>
        <div class="stat ${placementClass(l.avgWith)}"><span class="v">${fixed(l.avgWith)}</span><span class="k">Avg place</span></div>
        <div class="stat"><span class="v">${pct(l.top4With)}</span><span class="k">Top 4</span></div>
        <div class="stat"><span class="v">${l.games}</span><span class="k">Games</span></div>
      </div>
      <div>
        ${track(l.avgWith, l.avgWithout)}
        <div class="legend"><span><i class="w"></i>With ${fixed(l.avgWith)}</span><span><i class="wo"></i>Without ${fixed(l.avgWithout)}</span><span>Held in ${pct(l.rate)} of this comp's games</span></div>
      </div>
      ${swaps.length ? `<div class="swaps">${swaps.join('')}</div>` : ''}
    </article>`;
  }

  function filteredLines() {
    let lines = stats.lines.filter(
      (l) =>
        (state.lineType === 'all' || l.type === state.lineType) &&
        (state.lineItem === 'all' || l.id === state.lineItem) &&
        (!state.lineComp || l.compId === state.lineComp)
    );
    if (state.lineSort === 'placement') lines = [...lines].sort((a, b) => a.avgWith - b.avgWith);
    else if (state.lineSort === 'common') lines = [...lines].sort((a, b) => b.games - a.games);
    return lines;
  }

  function renderLineControls() {
    const scoped = stats.lines.filter((l) => !state.lineComp || l.compId === state.lineComp);
    const counts = { all: scoped.length };
    for (const l of scoped) counts[l.type] = (counts[l.type] || 0) + 1;
    document.getElementById('line-types').innerHTML = Object.entries(TYPE_LABELS)
      .filter(([k]) => k === 'all' || k === state.lineType || counts[k])
      .map(([k, v]) => `<button data-type="${k}" aria-pressed="${state.lineType === k}">${v} <span style="opacity:.6">${counts[k] || 0}</span></button>`)
      .join('');

    const items = new Map();
    for (const l of scoped) if (state.lineType === 'all' || l.type === state.lineType) items.set(l.id, l.type);
    const group = (type, label) => {
      const opts = [...items].filter(([, t]) => t === type).map(([id]) => [id, name('items', id)]).sort((a, b) => a[1].localeCompare(b[1]));
      return opts.length
        ? `<optgroup label="${label}">${opts.map(([id, n]) => `<option value="${esc(id)}"${state.lineItem === id ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`
        : '';
    };
    document.getElementById('line-item').innerHTML =
      `<option value="all">Any emblem or artifact</option>${group('emblem', 'Emblems')}${group('artifact', 'Artifacts')}`;

    document.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === state.lineSort)));
    document.getElementById('line-comp-chip').innerHTML = state.lineComp
      ? `<span class="chip-filter">${esc(compName(state.lineComp))}<button data-clear-comp aria-label="Show lines for all comps">×</button></span>`
      : '';
  }

  function renderLines() {
    renderLineControls();
    const lines = filteredLines();
    document.getElementById('line-grid').innerHTML = lines.length
      ? lines.slice(0, state.lineLimit).map(lineCard).join('')
      : '<p class="empty">No lines match these filters yet. More games make more lines clear the sample-size bar.</p>';
    document.getElementById('line-more').hidden = lines.length <= state.lineLimit;
  }

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    const navLink = e.target.closest('.nav a, a.brand');
    if (navLink && bundle) {
      e.preventDefault();
      showPage(navLink.dataset.page || 'comps');
      return;
    }
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (d.toggle) {
      const comp = compsById.get(d.toggle);
      const panel = document.getElementById(`items-${d.toggle}`);
      const open = !state.expanded.has(d.toggle);
      if (open) state.expanded.add(d.toggle);
      else state.expanded.delete(d.toggle);
      el.setAttribute('aria-expanded', String(open));
      if (open && !panel.innerHTML) panel.innerHTML = comp.itemization.map(carryPanel).join('');
      panel.hidden = !open;
    } else if (d.gotoLines) {
      goToLines(d.gotoLines);
    } else if (d.gotoComp) {
      goToComp(d.gotoComp);
    } else if (d.unpin !== undefined) {
      state.pinned = null;
      renderComps();
    } else if (d.type) {
      Object.assign(state, { lineType: d.type, lineItem: 'all', lineLimit: LINES_PAGE });
      renderLines();
    } else if (d.sort) {
      state.lineSort = d.sort;
      renderLines();
    } else if (d.clearComp !== undefined) {
      state.lineComp = null;
      state.lineLimit = LINES_PAGE;
      renderLines();
    } else if (el.id === 'line-more') {
      state.lineLimit += LINES_PAGE;
      renderLines();
    }
  });
  document.getElementById('line-item')?.addEventListener('change', (e) => {
    state.lineItem = e.target.value;
    state.lineLimit = LINES_PAGE;
    renderLines();
  });

  // Deep links: index.html#c13 pins a comp, lines.html#comp=c13 filters lines.
  const hash = decodeURIComponent(location.hash.slice(1));
  if (/^c\d+$/.test(hash) && compsById.has(hash)) {
    state.pinned = hash;
    state.expanded.add(hash);
  }
  const compParam = /^comp=(c\d+)$/.exec(hash);
  if (compParam && compsById.has(compParam[1])) state.lineComp = compParam[1];

  renderMeta();
  if (bundle) showPage(state.page);
  else if (state.page === 'comps') renderComps();
  else renderLines();
  if (state.pinned) document.getElementById(`comp-${state.pinned}`)?.scrollIntoView({ block: 'start' });
})();
