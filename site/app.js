(async function () {
  'use strict';

  async function loadData() {
    if (window.__ROLLDOWN__) return window.__ROLLDOWN__;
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

  let stats;
  let assets;
  try {
    ({ stats, assets } = await loadData());
  } catch (err) {
    document.getElementById('comp-list').innerHTML =
      `<p class="empty">No data yet. Run <code>npm run refresh</code> to pull matches, then reload. (${esc(err.message)})</p>`;
    return;
  }

  const LINES_PAGE = 24;
  const TYPE_LABELS = { all: 'All', star3: '3★ units', emblem: 'Emblems', augment: 'Augments', trait: 'Trait breakpoints' };
  const compsById = new Map(stats.comps.map((c) => [c.id, c]));
  const minPerformingGames = Math.max(15, Math.round(stats.sample.boards * 0.01));

  const state = {
    view: 'comps',
    rank: 'played',
    expanded: new Set(),
    pinned: null,
    lineType: 'all',
    lineComp: 'all',
    lineSort: 'lift',
    lineLimit: LINES_PAGE,
  };

  // ---------- helpers ----------
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }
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
    const label = name(kind, id);
    return src
      ? `<img class="icon" src="${src}" alt="" loading="lazy">`
      : `<span class="fallback" aria-hidden="true">${esc(initials(label))}</span>`;
  }
  function costOf(id) {
    return assets.units?.[id]?.cost || stats.units[id]?.cost || 1;
  }
  function portrait(id, extraClass = '') {
    return `<div class="portrait cost-${costOf(id)} ${extraClass}" title="${esc(name('units', id))}">${icon('units', id)}</div>`;
  }
  function itemIcon(id) {
    return `<span class="item-icon" title="${esc(name('items', id))}">${icon('items', id)}</span>`;
  }
  function stars(avgStar) {
    if (avgStar >= 2.5) return '★★★';
    if (avgStar >= 1.6) return '★★';
    return '';
  }
  function traitLabel(id, tier) {
    const bp = stats.breakpoints[id]?.[tier];
    return `${bp ? `${bp} ` : ''}${name('traits', id)}`;
  }
  function traitChip(t) {
    const img = assets.traits?.[t.id]?.icon ? `<img src="${assets.traits[t.id].icon}" alt="">` : '';
    return `<span class="trait s${Math.min(4, Math.max(1, t.style))}" title="On ${pct(t.rate)} of boards"><span class="hex">${img}</span>${esc(traitLabel(t.id, t.tier))}</span>`;
  }

  // Readable comp names: "<signature trait> <main carry>", disambiguated
  // when two comps would otherwise share a name.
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

  // ---------- meta strip ----------
  function renderMeta() {
    const s = stats.sample;
    const tiers = s.tierCounts ? Object.keys(s.tierCounts).map((t) => t[0] + t.slice(1).toLowerCase()) : [];
    const tierText = tiers.length > 1 ? `${tiers[0]}–${tiers[tiers.length - 1]}` : tiers[0] || '';
    const parts = [
      // Match data doesn't always carry a readable version; Data Dragon's
      // current release shares the live patch number.
      stats.patch || assets.ddragonVersion
        ? `Patch <b>${esc(stats.patch || assets.ddragonVersion.split('.').slice(0, 2).join('.'))}</b>`
        : null,
      `Set <b>${esc(stats.setNumber)}</b>`,
      `<b>${esc(stats.platform)}</b>`,
      `<b>${s.matches.toLocaleString()}</b> games · ${s.boards.toLocaleString()} boards`,
      s.players ? `top <b>${s.players}</b> players${tierText ? ` (${esc(tierText)})` : ''}` : null,
      `updated <b title="${esc(stats.generatedAt)}">${timeAgo(stats.generatedAt)}</b>`,
    ];
    document.getElementById('meta').innerHTML = parts.filter(Boolean).map((p) => `<span>${p}</span>`).join('');
  }

  // ---------- comps ----------
  function rankedComps() {
    if (state.rank === 'performing') {
      return stats.comps
        .filter((c) => c.games >= minPerformingGames)
        .sort((a, b) => a.adjustedPlacement - b.adjustedPlacement)
        .slice(0, 10);
    }
    return [...stats.comps].sort((a, b) => b.games - a.games).slice(0, 10);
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
          ? `<button class="linkish" data-goto-lines="${comp.id}">${nLines} conditional line${nLines > 1 ? 's' : ''} →</button>`
          : '<span style="color:var(--muted)">No conditional lines with enough games</span>'}
      </div>
      <div class="itemization" id="items-${comp.id}"${open ? '' : ' hidden'}>${open ? comp.itemization.map(carryPanel).join('') : ''}</div>
    </article>`;
  }

  function renderComps() {
    document.querySelectorAll('[data-rank]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rank === state.rank)));
    document.getElementById('comps-hint').textContent =
      state.rank === 'performing'
        ? `Lowest average placement, adjusted for sample size · comps with at least ${minPerformingGames} games`
        : `Most-played comps on the current patch`;

    const list = rankedComps();
    if (!state.expanded.size && list[0]) state.expanded.add(list[0].id);

    let html = '';
    if (state.pinned && !list.some((c) => c.id === state.pinned)) {
      html += `<div class="toolbar" style="margin:0"><span class="tag">Selected comp</span><button class="linkish" data-unpin>Back to top 10</button></div>`;
      html += compCard(compsById.get(state.pinned), '—');
    }
    html += list.length ? list.map((c, i) => compCard(c, `#${i + 1}`)).join('') : '<p class="empty">No comps have enough games yet.</p>';
    document.getElementById('comp-list').innerHTML = html;
  }

  // ---------- conditional lines ----------
  function conditionView(l) {
    switch (l.type) {
      case 'star3':
        return { kicker: 'If you hit', title: `3★ ${name('units', l.id)}`, icon: `<div class="cond-icon portrait cost-${costOf(l.id)}">${icon('units', l.id)}</div>` };
      case 'emblem':
        return { kicker: 'If you have', title: name('items', l.id), icon: `<div class="cond-icon">${icon('items', l.id)}</div>` };
      case 'augment':
        return { kicker: 'If you take augment', title: name('augments', l.id), icon: `<div class="cond-icon" title="${esc(assets.augments?.[l.id]?.desc || '')}">${icon('augments', l.id)}</div>` };
      default: {
        const src = assets.traits?.[l.id]?.icon;
        return {
          kicker: 'If you reach',
          title: traitLabel(l.id, l.tier),
          icon: `<div class="cond-icon trait-icon">${src ? `<img src="${src}" alt="">` : ''}</div>`,
        };
      }
    }
  }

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
    const cv = conditionView(l);
    const carries = comp.itemization.map((it) => it.unitId).slice(0, 3);
    const swaps = [];
    if (l.adds.length) swaps.push(`<span class="grp"><span class="plus">+ Add</span>${l.adds.map((u) => portrait(u)).join('')}</span>`);
    if (l.drops.length) swaps.push(`<span class="grp"><span class="minus">− Cut</span>${l.drops.map((u) => portrait(u)).join('')}</span>`);
    return `<article class="line-card">
      <div class="cond">${cv.icon}<div><span class="if">${esc(cv.kicker)}</span><h3>${esc(cv.title)}</h3></div></div>
      <div class="then">
        <span class="arrow" aria-hidden="true">→</span>
        <div><span class="play">Play</span><br><button class="linkish" data-goto-comp="${comp.id}">${esc(compName(comp.id))}</button></div>
        <div class="mini-board">${carries.map((u) => portrait(u)).join('')}</div>
      </div>
      <div class="line-stats">
        <span class="lift" title="Adjusted for sample size">▲ ${fixed(l.lift)} places better</span>
        <div class="stat ${placementClass(l.avgWith)}"><span class="v">${fixed(l.avgWith)}</span><span class="k">Avg place</span></div>
        <div class="stat"><span class="v">${pct(l.top4With)}</span><span class="k">Top 4</span></div>
        <div class="stat"><span class="v">${l.games}</span><span class="k">Games · ${pct(l.rate)} of comp</span></div>
      </div>
      <div>
        ${track(l.avgWith, l.avgWithout)}
        <div class="legend"><span><i class="w"></i>With ${fixed(l.avgWith)}</span><span><i class="wo"></i>Without ${fixed(l.avgWithout)}</span></div>
      </div>
      ${swaps.length ? `<div class="swaps">${swaps.join('')}</div>` : ''}
    </article>`;
  }

  function filteredLines() {
    let lines = stats.lines.filter(
      (l) => (state.lineType === 'all' || l.type === state.lineType) && (state.lineComp === 'all' || l.compId === state.lineComp)
    );
    if (state.lineSort === 'placement') lines = [...lines].sort((a, b) => a.avgWith - b.avgWith);
    else if (state.lineSort === 'common') lines = [...lines].sort((a, b) => b.games - a.games);
    return lines;
  }

  function renderLineControls() {
    const counts = { all: 0 };
    for (const l of stats.lines) {
      if (state.lineComp !== 'all' && l.compId !== state.lineComp) continue;
      counts.all += 1;
      counts[l.type] = (counts[l.type] || 0) + 1;
    }
    document.getElementById('line-types').innerHTML = Object.entries(TYPE_LABELS)
      .filter(([k]) => k === 'all' || k === state.lineType || counts[k])
      .map(([k, v]) => `<button data-type="${k}" aria-pressed="${state.lineType === k}">${v} <span style="opacity:.6">${counts[k] || 0}</span></button>`)
      .join('');
    const withLines = stats.comps.filter((c) => linesByComp.has(c.id));
    document.getElementById('line-comp').innerHTML =
      `<option value="all">All comps</option>` +
      withLines.map((c) => `<option value="${c.id}"${state.lineComp === c.id ? ' selected' : ''}>${esc(compName(c.id))}</option>`).join('');
    document.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === state.lineSort)));
  }

  function renderLines() {
    renderLineControls();
    const lines = filteredLines();
    document.getElementById('line-grid').innerHTML = lines.length
      ? lines.slice(0, state.lineLimit).map(lineCard).join('')
      : '<p class="empty">No lines match these filters yet. More games make more lines clear the sample-size bar.</p>';
    document.getElementById('line-more').hidden = lines.length <= state.lineLimit;
  }

  // ---------- views & events ----------
  function setView(view, { scroll = true } = {}) {
    state.view = view;
    document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === view)));
    document.getElementById('view-comps').hidden = view !== 'comps';
    document.getElementById('view-lines').hidden = view !== 'lines';
    if (location.hash !== `#${view}`) {
      try {
        history.replaceState(null, '', `#${view}`);
      } catch {
        // sandboxed embeds may forbid URL changes
      }
    }
    if (view === 'comps') renderComps();
    else renderLines();
    if (scroll) window.scrollTo({ top: 0 });
  }

  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => setView(t.dataset.view)));
  window.addEventListener('hashchange', () => {
    const v = location.hash.slice(1);
    if ((v === 'comps' || v === 'lines') && v !== state.view) setView(v);
  });

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (d.rank) {
      state.rank = d.rank;
      state.pinned = null;
      renderComps();
    } else if (d.toggle) {
      const comp = compsById.get(d.toggle);
      const panel = document.getElementById(`items-${d.toggle}`);
      const open = !state.expanded.has(d.toggle);
      if (open) state.expanded.add(d.toggle);
      else state.expanded.delete(d.toggle);
      el.setAttribute('aria-expanded', String(open));
      if (open && !panel.innerHTML) panel.innerHTML = comp.itemization.map(carryPanel).join('');
      panel.hidden = !open;
    } else if (d.gotoLines) {
      state.lineComp = d.gotoLines;
      state.lineType = 'all';
      state.lineLimit = LINES_PAGE;
      setView('lines');
    } else if (d.gotoComp) {
      state.pinned = d.gotoComp;
      state.expanded.add(d.gotoComp);
      setView('comps', { scroll: false });
      document.getElementById(`comp-${d.gotoComp}`)?.scrollIntoView({ block: 'start' });
    } else if (d.unpin !== undefined) {
      state.pinned = null;
      renderComps();
    } else if (d.type) {
      state.lineType = d.type;
      state.lineLimit = LINES_PAGE;
      renderLines();
    } else if (d.sort) {
      state.lineSort = d.sort;
      renderLines();
    } else if (el.id === 'line-more') {
      state.lineLimit += LINES_PAGE;
      renderLines();
    }
  });
  document.getElementById('line-comp').addEventListener('change', (e) => {
    state.lineComp = e.target.value;
    state.lineLimit = LINES_PAGE;
    renderLines();
  });

  renderMeta();
  setView(location.hash === '#lines' ? 'lines' : 'comps', { scroll: false });
})();
