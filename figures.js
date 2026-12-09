(() => {
  const {s, YEARS} = NZ;
  const rank = (r, year) => Number(r['rank_wha_' + year]);
  const score = (r, year) => Number(r['wha_' + year]).toFixed(2);
  const editionLines = (r) => YEARS.map((year) => [String(year), 'rank ' + rank(r, year) + ' · score ' + score(r, year)]);
  const ticksFor = (n) => [1, 20, 40, 60, 80].filter((t) => t <= n);
  // What moved a rank: for each indicator, whether the country gained or lost on the others, largest gain first.
  const WHY = [['stunting', 'Stunting'], ['wasting', 'Wasting'], ['overweight', 'Child overweight'], ['anemia', 'Anemia'], ['lbw', 'Low birthweight'], ['ebf', 'Breastfeeding']];
  const reasons = (r, change) => {
    if (r.why_stunting == null) return [];
    const list = WHY.map(([k, label]) => ({label, gain: Number(r['why_' + k]), values: Number(r[k + '_2015']).toFixed(1) + '% → ' + Number(r[k + '_2026']).toFixed(1) + '%'}));
    list.sort((a, b) => (change < 0 ? a.gain - b.gain : b.gain - a.gain));
    return [['What moved the rank, 2015 to 2026'], ...list.map((w) => [w.label, w.values, Math.abs(w.gain) < 0.02 ? 'same' : NZ.dir(w.gain)]), ['▲ gained on other countries · ▼ fell behind', null, 'nz-tip-key']];
  };
  const describe = (r, change) => [...editionLines(r), ['2015 to 2026', NZ.places(change)], ...reasons(r, change)];

  // Figure 1: one line per country across the three editions.
  let pinned = null, pinAt = null;
  dash.draw('fig-paths', (el) => {
    const rows = NZ.rows(el, el.dataset.source);
    if (!rows) return;
    const n = rows.length, W = Math.max(300, el.clientWidth), wide = W >= 620;
    const data = rows.map((r) => ({r, ranks: YEARS.map((year) => rank(r, year)), change: Number(r.rank_change_2015_2026)}));
    const byChange = data.slice().sort((a, b) => b.change - a.change);
    const hot = new Set([...byChange.slice(0, 5), ...byChange.slice(-5)]);
    const rowH = 12, top = 44, H = top + (n - 1) * rowH + 40;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Rank of ${n} countries in the 2015, 2019 and 2026 NeSNI-WHA, one line per country. The five largest climbs and five largest falls since 2015 are highlighted.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    const nameW = NZ.measure(svg, data.map((d) => d.r.country), 'strong');
    const leftW = wide ? NZ.measure(svg, [...hot].map((d) => d.r.country), 'strong') + 28 : 0;
    const x0 = leftW + 30, x2 = W - nameW - 36;
    const x = NZ.lin(YEARS[0], YEARS[2], x0, x2), y = (rk) => top + (rk - 1) * rowH;
    const xs = YEARS.map(x);
    const points = (d) => d.ranks.map((rk, i) => xs[i] + ',' + y(rk)).join(' ');

    // Left labels for the highlighted countries, nudged apart where 2015 ranks sit close.
    const left = wide ? [...hot].sort((a, b) => a.ranks[0] - b.ranks[0]).map((d) => ({d, y: y(d.ranks[0])})) : [];
    left.forEach((l, i) => { if (i && l.y < left[i - 1].y + rowH) l.y = left[i - 1].y + rowH; });

    const grid = s('g');
    for (const t of [1, 10, 20, 30, 40, 50, 60, 70, 80].filter((v) => v <= n)) {
      grid.append(s('line', {class: 'nz-grid', x1: x0, x2: x2, y1: y(t), y2: y(t)}));
      if (!left.some((l) => Math.abs(l.y - y(t)) <= rowH)) grid.append(s('text', {x: x0 - 8, y: y(t) + 3.5, 'text-anchor': 'end'}, t));
    }
    YEARS.forEach((year, i) => {
      grid.append(s('line', {class: 'nz-axis', x1: xs[i], x2: xs[i], y1: y(1) - 6, y2: y(n) + 8}));
      grid.append(s('text', {class: 'strong', x: xs[i], y: top - 26, 'text-anchor': 'middle', style: 'font-size:13px'}, year));
      grid.append(s('text', {class: 'strong', x: xs[i], y: y(n) + 28, 'text-anchor': 'middle', style: 'font-size:13px'}, year));
    });
    grid.append(s('text', {x: x2 + 12, y: top - 10}, 'Rank in ' + YEARS[2]));
    if (wide) grid.append(s('text', {x: x0 - 8, y: top - 10, 'text-anchor': 'end'}, 'Rank in ' + YEARS[0]));
    svg.append(grid);

    const base = s('g'), hotG = s('g'), labels = s('g');
    const labelOf = new Map();
    for (const d of data) {
      const dir = NZ.dir(d.change), isHot = hot.has(d);
      (isHot ? hotG : base).append(s('polyline', {class: isHot ? 'nz-line hot ' + dir : 'nz-line', points: points(d)}));
      if (isHot) d.ranks.forEach((rk, i) => hotG.append(s('circle', {class: 'nz-pt nz-hotpt ' + dir, cx: xs[i], cy: y(rk), r: 3.5})));
      const g = s('g');
      g.append(s('text', {x: x2 + 28, y: y(d.ranks[2]) + 3.5, 'text-anchor': 'end'}, d.ranks[2]));
      g.append(s('text', {class: isHot ? 'strong' : '', x: x2 + 34, y: y(d.ranks[2]) + 3.5}, d.r.country));
      labels.append(g);
      labelOf.set(d, g);
    }
    for (const l of left) {
      labels.append(s('text', {class: 'strong', x: x0 - 30, y: l.y + 3.5, 'text-anchor': 'end'}, l.d.r.country));
      labels.append(s('text', {x: x0 - 8, y: l.y + 3.5, 'text-anchor': 'end'}, l.d.ranks[0]));
    }
    const hover = s('g', {class: 'nz-hover'});
    svg.append(base, hotG, labels, hover);

    let shown = null;
    const show = (d) => {
      if (d === shown) return;
      if (shown) labelOf.get(shown).lastChild.setAttribute('class', hot.has(shown) ? 'strong' : '');
      shown = d;
      hover.replaceChildren();
      svg.classList.toggle('nz-dim', !!d);
      if (!d) return;
      const dir = NZ.dir(d.change);
      hover.append(s('polyline', {class: 'nz-line ' + dir, points: points(d)}));
      d.ranks.forEach((rk, i) => hover.append(s('circle', {class: 'nz-pt ' + dir, cx: xs[i], cy: y(rk), r: 4.5})));
      labelOf.get(d).lastChild.setAttribute('class', 'strong');
    };
    const pick = (px, py) => {
      if (px > x2 + 6) return data.find((d) => d.ranks[2] === Math.round((py - top) / rowH) + 1) || null;
      if (px < x0 - 6) return null;
      const i = px <= xs[1] ? 0 : 1, t = Math.max(0, Math.min(1, (px - xs[i]) / (xs[i + 1] - xs[i])));
      let best = null, bestGap = 8;
      for (const d of data) {
        const gap = Math.abs(y(d.ranks[i]) + (y(d.ranks[i + 1]) - y(d.ranks[i])) * t - py);
        if (gap < bestGap) { bestGap = gap; best = d; }
      }
      return best;
    };
    const at = (evt) => {
      const box = svg.getBoundingClientRect(), k = W / box.width;
      return pick((evt.clientX - box.left) * k, (evt.clientY - box.top) * k);
    };
    const byIso = (iso) => data.find((d) => d.r.iso_code === iso) || null;
    // A pinned country keeps its tooltip, placed where it was clicked.
    const pinTip = () => {
      const d = byIso(pinned);
      if (!d || !pinAt) return tip.hide();
      const box = el.getBoundingClientRect();
      tip.show({clientX: box.left + pinAt[0], clientY: box.top + pinAt[1]}, d.r.country, describe(d.r, d.change));
    };
    svg.addEventListener('pointermove', (evt) => {
      const d = at(evt);
      show(d || byIso(pinned));
      if (d) tip.show(evt, d.r.country, describe(d.r, d.change));
      else pinTip();
    });
    svg.addEventListener('pointerleave', () => { show(byIso(pinned)); pinTip(); });
    svg.addEventListener('click', (evt) => {
      const d = at(evt), box = el.getBoundingClientRect();
      pinned = d && d.r.iso_code !== pinned ? d.r.iso_code : null;
      pinAt = pinned ? [evt.clientX - box.left, evt.clientY - box.top] : null;
      show(byIso(pinned));
      pinTip();
    });
    show(byIso(pinned));
  });

  // Figure 2: the ten largest climbs and falls, one row per country, three markers per row.
  const movers = (direction) => (el) => {
    const rows = NZ.rows(el, el.dataset.source);
    if (!rows) return;
    const n = rows.length, W = Math.max(260, el.clientWidth), sign = direction === 'up' ? -1 : 1;
    const list = rows.slice().sort((a, b) => sign * (Number(a.rank_change_2015_2026) - Number(b.rank_change_2015_2026))).slice(0, 10);
    const rowH = 30, top = 30, H = top + list.length * rowH + 4;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `The ten countries with the largest ${direction === 'up' ? 'gain' : 'loss'} in NeSNI-WHA rank from 2015 to 2026, with their rank in 2015, 2019 and 2026.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    const nameW = NZ.measure(svg, list.map((r) => r.country), 'strong');
    const x = NZ.lin(n, 1, nameW + 26, W - 56);
    for (const t of ticksFor(n)) {
      svg.append(s('line', {class: 'nz-grid', x1: x(t), x2: x(t), y1: top - 6, y2: H - 4}));
      svg.append(s('text', {x: x(t), y: 14, 'text-anchor': 'middle'}, t));
    }
    svg.append(s('text', {x: nameW + 4, y: 14, 'text-anchor': 'end'}, 'Rank'));
    svg.append(s('text', {x: W - 2, y: 14, 'text-anchor': 'end'}, 'Change'));
    list.forEach((r, i) => {
      const cy = top + i * rowH + rowH / 2, px = YEARS.map((year) => x(rank(r, year))), change = Number(r.rank_change_2015_2026);
      const g = s('g');
      const hit = s('rect', {class: 'nz-rowhit', x: 0, y: cy - rowH / 2, width: W, height: rowH, rx: 4});
      g.append(hit);
      g.append(s('text', {class: 'strong', x: nameW + 4, y: cy + 4, 'text-anchor': 'end'}, r.country));
      g.append(s('polyline', {class: 'nz-line hot ' + direction, points: px.map((v) => v + ',' + cy).join(' ')}));
      g.append(s('circle', {class: 'nz-ring ' + direction, cx: px[0], cy, r: 4.5}));
      g.append(s('circle', {class: 'nz-pt ' + direction, cx: px[1], cy, r: 3.5}));
      g.append(s('circle', {class: 'nz-pt ' + direction, cx: px[2], cy, r: 6, style: 'stroke-width:2'}));
      g.append(s('text', {class: 'strong', x: W - 2, y: cy + 4, 'text-anchor': 'end'}, NZ.signed(change)));
      g.addEventListener('pointermove', (evt) => {
        hit.classList.add('on');
        tip.show(evt, r.country, describe(r, change));
      });
      g.addEventListener('pointerleave', () => { hit.classList.remove('on'); tip.hide(); });
      svg.append(g);
    });
  };
  dash.draw('fig-climbs', movers('up'));
  dash.draw('fig-falls', movers('down'));

  // Figure 3: rank in one edition against rank in a later one.
  const agree = (from, to) => (el) => {
    const rows = NZ.rows(el, 'nesni_wha');
    if (!rows) return;
    const n = rows.length, W = Math.max(220, Math.min(el.clientWidth, 400));
    const left = 46, bottom = 40, plot = W - left - 12, H = plot + 14 + bottom;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `NeSNI-WHA rank in ${from} against rank in ${to} for ${n} countries. Dots above the diagonal moved up.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    const x = NZ.lin(n, 1, left + 6, left + plot - 6), y = NZ.lin(n, 1, 14 + plot - 6, 14 + 6);
    for (const t of ticksFor(n)) {
      svg.append(s('line', {class: 'nz-grid', x1: x(t), x2: x(t), y1: 14, y2: 14 + plot}));
      svg.append(s('line', {class: 'nz-grid', x1: left, x2: left + plot, y1: y(t), y2: y(t)}));
      svg.append(s('text', {x: x(t), y: 14 + plot + 15, 'text-anchor': 'middle'}, t));
      svg.append(s('text', {x: left - 7, y: y(t) + 3.5, 'text-anchor': 'end'}, t));
    }
    svg.append(s('line', {class: 'nz-ref', x1: x(n), y1: y(n), x2: x(1), y2: y(1)}));
    svg.append(s('text', {x: left + plot / 2, y: H - 6, 'text-anchor': 'middle'}, 'Rank in ' + from));
    svg.append(s('text', {transform: `translate(12 ${14 + plot / 2}) rotate(-90)`, 'text-anchor': 'middle'}, 'Rank in ' + to));
    const pts = rows.map((r) => ({r, a: rank(r, from), b: rank(r, to), cx: x(rank(r, from)), cy: y(rank(r, to)), change: rank(r, from) - rank(r, to)}));
    for (const p of pts) svg.append(s('circle', {class: 'nz-pt ' + NZ.dir(p.change), cx: p.cx, cy: p.cy, r: 3.5, style: 'stroke-width:1'}));
    const byChange = pts.slice().sort((p, q) => q.change - p.change);
    for (const [p, up] of [[byChange[0], true], [byChange[byChange.length - 1], false]]) {
      const w = NZ.measure(svg, [p.r.country], 'strong');
      const toLeft = up ? p.cx - 8 - w > left : p.cx + 8 + w > left + plot;
      svg.append(s('text', {class: 'strong halo', x: toLeft ? p.cx - 8 : p.cx + 8, y: p.cy + (up ? -4 : 11), 'text-anchor': toLeft ? 'end' : 'start'}, p.r.country));
    }
    const focus = s('circle', {class: 'nz-focus', r: 6.5, visibility: 'hidden'});
    svg.append(focus);
    svg.addEventListener('pointermove', (evt) => {
      const box = svg.getBoundingClientRect(), k = W / box.width, px = (evt.clientX - box.left) * k, py = (evt.clientY - box.top) * k;
      let best = null, bestGap = 24;
      for (const p of pts) {
        const gap = Math.hypot(p.cx - px, p.cy - py);
        if (gap < bestGap) { bestGap = gap; best = p; }
      }
      focus.setAttribute('visibility', best ? 'visible' : 'hidden');
      if (!best) return tip.hide();
      focus.setAttribute('cx', best.cx);
      focus.setAttribute('cy', best.cy);
      tip.show(evt, best.r.country, [[String(from), 'rank ' + best.a], [String(to), 'rank ' + best.b], ['Change', NZ.places(best.change)]]);
    });
    svg.addEventListener('pointerleave', () => { focus.setAttribute('visibility', 'hidden'); tip.hide(); });
  };
  dash.draw('fig-agree-a', agree(2015, 2019));
  dash.draw('fig-agree-b', agree(2019, 2026));
  dash.draw('fig-agree-c', agree(2015, 2026));

  // Figure 4: median and interquartile range of one indicator in each edition.
  const indicator = (name) => (el) => {
    const rows = NZ.rows(el, 'indicator_summary');
    if (!rows) return;
    const row = rows.find((r) => r.indicator === name);
    if (!row) return el.replaceChildren(NZ.h('p', 'nz-msg', '—'));
    const W = Math.max(180, el.clientWidth), H = 164, base = H - 24;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${row.label}: median ${YEARS.map((year) => row['median_' + year] + '% in ' + year).join(', ')}.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    const x = NZ.lin(YEARS[0], YEARS[2], 28, W - 28);
    const y = NZ.lin(0, Math.max(...YEARS.map((year) => row['q3_' + year])) * 1.12, base, 20);
    const at = (key) => YEARS.map((year) => x(year) + ',' + y(row[key + '_' + year]));
    svg.append(s('line', {class: 'nz-axis', x1: 8, x2: W - 8, y1: base, y2: base}));
    svg.append(s('polygon', {class: 'nz-band c3', points: [...at('q3'), ...at('q1').reverse()].join(' ')}));
    svg.append(s('polyline', {class: 'nz-line hot c3', points: at('median').join(' ')}));
    for (const year of YEARS) {
      const cx = x(year), cy = y(row['median_' + year]);
      svg.append(s('circle', {class: 'nz-pt c3', cx, cy, r: 4.5, style: 'stroke-width:2'}));
      svg.append(s('text', {class: 'strong halo', x: cx, y: cy - 10, 'text-anchor': 'middle', style: 'font-size:12px'}, row['median_' + year].toFixed(1)));
      svg.append(s('text', {x: cx, y: H - 6, 'text-anchor': 'middle'}, year));
    }
    svg.addEventListener('pointermove', (evt) => {
      const box = svg.getBoundingClientRect(), px = ((evt.clientX - box.left) * W) / box.width;
      const year = YEARS.reduce((best, v) => (Math.abs(x(v) - px) < Math.abs(x(best) - px) ? v : best));
      tip.show(evt, year + ' edition', [['Median', row['median_' + year].toFixed(1) + '%'], ['25th to 75th percentile', row['iqr_' + year] + '%']]);
    });
    svg.addEventListener('pointerleave', () => tip.hide());
  };
  for (const name of ['stunting', 'wasting', 'overweight', 'anemia', 'lbw', 'ebf']) dash.draw('ind-' + name, indicator(name));

  // Summary: every country on the common scale in the three editions, with the median and interquartile range.
  dash.draw('fig-trend', (el) => {
    const rows = NZ.rows(el, 'country_scores');
    if (!rows) return;
    const W = Math.max(280, el.clientWidth), H = 300, top = 18, base = H - 30;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Score of ${rows.length} countries on a common scale in the 2015, 2019 and 2026 editions, with the median and interquartile range.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    const data = rows.map((r) => ({r, v: YEARS.map((year) => Number(r['cs_' + year]))}));
    const all = data.flatMap((d) => d.v);
    const lo = Math.floor(Math.min(...all)), hi = Math.ceil(Math.max(...all));
    const x = NZ.lin(YEARS[0], YEARS[2], 58, W - 34), y = NZ.lin(lo, hi, base, top), xs = YEARS.map(x);
    const points = (values) => values.map((v, i) => xs[i] + ',' + y(v)).join(' ');
    for (let t = lo; t <= hi; t++) {
      svg.append(s('line', {class: 'nz-grid', x1: 30, x2: W - 8, y1: y(t), y2: y(t)}));
      svg.append(s('text', {x: 22, y: y(t) + 3.5, 'text-anchor': 'end'}, t));
    }
    YEARS.forEach((year, i) => svg.append(s('text', {class: 'strong', x: xs[i], y: H - 8, 'text-anchor': 'middle', style: 'font-size:12px'}, year)));
    const quantile = (values, p) => {
      const sorted = values.slice().sort((a, b) => a - b), i = (sorted.length - 1) * p, k = Math.floor(i);
      return sorted[k] + (sorted[Math.min(k + 1, sorted.length - 1)] - sorted[k]) * (i - k);
    };
    const stat = (p) => YEARS.map((year, i) => quantile(data.map((d) => d.v[i]), p));
    const q1 = stat(0.25), mid = stat(0.5), q3 = stat(0.75);
    const lines = s('g');
    for (const d of data) lines.append(s('polyline', {class: 'nz-line', points: points(d.v)}));
    const summary = s('g');
    summary.append(s('polygon', {class: 'nz-band c3', points: points(q3) + ' ' + points(q1).split(' ').reverse().join(' ')}));
    summary.append(s('polyline', {class: 'nz-line hot c3', style: 'stroke-width:3', points: points(mid)}));
    mid.forEach((v, i) => {
      summary.append(s('circle', {class: 'nz-pt nz-hotpt c3', cx: xs[i], cy: y(v), r: 5, style: 'stroke-width:2'}));
      summary.append(s('text', {class: 'strong halo', x: xs[i], y: y(v) - 11, 'text-anchor': 'middle', style: 'font-size:13px'}, v.toFixed(2)));
    });
    const hover = s('g', {class: 'nz-hover'});
    svg.append(lines, summary, hover);
    svg.addEventListener('pointermove', (evt) => {
      const box = svg.getBoundingClientRect(), k = W / box.width, px = (evt.clientX - box.left) * k, py = (evt.clientY - box.top) * k;
      const i = px <= xs[1] ? 0 : 1, t = Math.max(0, Math.min(1, (px - xs[i]) / (xs[i + 1] - xs[i])));
      let best = null, bestGap = 10;
      for (const d of data) {
        const gap = Math.abs(y(d.v[i]) + (y(d.v[i + 1]) - y(d.v[i])) * t - py);
        if (gap < bestGap) { bestGap = gap; best = d; }
      }
      hover.replaceChildren();
      svg.classList.toggle('nz-dim', !!best);
      if (!best) return tip.hide();
      const delta = best.v[2] - best.v[0], dir = NZ.dir(delta);
      hover.append(s('polyline', {class: 'nz-line ' + dir, points: points(best.v)}));
      best.v.forEach((v, j) => hover.append(s('circle', {class: 'nz-pt ' + dir, cx: xs[j], cy: y(v), r: 4})));
      tip.show(evt, best.r.country, [...YEARS.map((year, j) => [String(year), best.v[j].toFixed(2)]), ['2015 to 2026', (delta > 0 ? '+' : delta < 0 ? '−' : '') + Math.abs(delta).toFixed(2)]]);
    });
    svg.addEventListener('pointerleave', () => { hover.replaceChildren(); svg.classList.remove('nz-dim'); tip.hide(); });
  });

  // Summary: for each indicator, how many countries had a better value in 2026 than in 2015.
  dash.draw('fig-improved', (el) => {
    const rows = NZ.rows(el, 'indicator_summary');
    if (!rows) return;
    const list = rows.slice().sort((a, b) => b.improved - a.improved);
    const W = Math.max(260, el.clientWidth), rowH = 48, H = list.length * rowH + 4;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Number of countries in which each indicator improved between the 2015 and 2026 editions: ' + list.map((r) => r.label + ' ' + r.improved + ' of ' + r.n).join(', ') + '.'});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    const names = {stunting: 'Stunting', wasting: 'Wasting', overweight: 'Childhood overweight', anemia: 'Anemia in women', lbw: 'Low birthweight', ebf: 'Exclusive breastfeeding'};
    const barW = W - NZ.measure(svg, list.map((r) => r.improved + ' of ' + r.n), 'strong') - 12;
    list.forEach((r, i) => {
      const y0 = i * rowH + 4, g = s('g');
      const hit = s('rect', {class: 'nz-rowhit', x: -4, y: y0 - 2, width: W + 8, height: rowH - 4, rx: 4});
      g.append(hit);
      g.append(s('text', {class: 'strong', x: 0, y: y0 + 13, style: 'font-size:12px'}, names[r.indicator] || r.label));
      g.append(s('text', {x: barW, y: y0 + 13, 'text-anchor': 'end'}, 'median ' + r.median_2015.toFixed(1) + '% to ' + r.median_2026.toFixed(1) + '%'));
      g.append(s('rect', {class: 'nz-track', x: 0, y: y0 + 21, width: barW, height: 10, rx: 5}));
      g.append(s('rect', {class: 'nz-fill c3', x: 0, y: y0 + 21, width: Math.max(10, (barW * r.improved) / r.n), height: 10, rx: 5}));
      g.append(s('text', {class: 'strong', x: W, y: y0 + 30, 'text-anchor': 'end', style: 'font-size:12px'}, r.improved + ' of ' + r.n));
      g.addEventListener('pointermove', (evt) => {
        hit.classList.add('on');
        tip.show(evt, r.label, [['Improved', r.improved + ' countries'], ['Did not improve', r.n - r.improved + ' countries'], ...YEARS.map((year) => ['Median, ' + year, r['median_' + year].toFixed(1) + '%'])]);
      });
      g.addEventListener('pointerleave', () => { hit.classList.remove('on'); tip.hide(); });
      svg.append(g);
    });
  });
})();
