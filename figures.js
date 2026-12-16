(() => {
  const {s, YEARS} = NZ;
  const rank = (r, year) => Number(r['rank_wha_' + year]);
  const score = (r, year) => Number(r['wha_' + year]).toFixed(2);
  const editionLines = (r) => YEARS.map((year) => [String(year), 'rank ' + rank(r, year) + ' · score ' + score(r, year)]);
  const ticksFor = (n) => [1, 20, 40, 60, 80, 100, 120, 140, 160].filter((t) => t <= n);
  // What moved a rank. Each indicator is marked by its own change (improved or worsened; lower is better, except for breastfeeding)
  // and listed under its effect on the rank, which follows the change relative to other countries. The main reason comes first.
  const WHY = [['stunting', 'Child stunting'], ['wasting', 'Child wasting'], ['overweight', 'Child overweight'], ['anemia', 'Anemia in women'], ['lbw', 'Low birthweight'], ['ebf', 'Exclusive breastfeeding in infants']];
  const EFFECT = {up: 'Raised the rank', down: 'Lowered the rank', same: 'Little effect on the rank'};
  const reasons = (r, change) => {
    if (r.why_stunting == null) return [];
    const list = WHY.map(([k, label]) => {
      const from = Number(r[k + '_2015']).toFixed(1), to = Number(r[k + '_2026']).toFixed(1), gain = Number(r['why_' + k]);
      const rose = Number(to) > Number(from), word = to === from ? 'no change' : rose === (k === 'ebf') ? 'improved' : 'worsened';
      const mark = to === from ? 'flat' : (word === 'improved' ? 'good' : 'bad') + (rose ? ' rise' : ' fall');
      return {label, gain, effect: Math.abs(gain) < 0.02 ? 'same' : NZ.dir(gain), values: from + '% → ' + to + '%', word, mark};
    });
    list.sort((a, b) => (change < 0 ? a.gain - b.gain : b.gain - a.gain));
    const lines = [];
    list.forEach((w, i) => {
      if (!i || w.effect !== list[i - 1].effect) lines.push([EFFECT[w.effect], null, i ? 'nz-tip-sub' : 'nz-tip-head']);
      lines.push([w.label, w.values, w.mark, w.word]);
    });
    // An indicator can improve and still lower the rank, or worsen and still raise it.
    if (list.some((w) => (w.effect === 'down' && w.word === 'improved') || (w.effect === 'up' && w.word === 'worsened'))) lines.push(['The rank follows the change relative to other countries.', null, 'nz-tip-key']);
    return lines;
  };
  const describe = (r, change) => [...editionLines(r), ['2015 to 2026', NZ.places(change)], ...reasons(r, change)];

  // Rank paths: one line per country across the three editions.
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

  // Climbs and falls: the ten largest of each, one row per country, three markers per row.
  // An arrowhead shows the direction of each move. Where a country doubles back, the two moves
  // share part of the line, so each arrowhead sits in the stretch the other move does not cover.
  const arrowhead = (cls, cy, a, b, dir) => {
    const lo = a[0] < b[0] ? a : b, hi = lo === a ? b : a, from = lo[0] + lo[1], to = hi[0] - hi[1];
    if (to - from < 13) return null;
    const m = (from + to) / 2;
    return s('path', {class: 'nz-arrow ' + cls, d: `M${m + 5 * dir} ${cy} L${m - 4 * dir} ${cy - 5} L${m - 4 * dir} ${cy + 5} Z`});
  };
  const legs = (px) => {
    const p = [[px[0], 6], [px[1], 4.5], [px[2], 7.5]], d1 = Math.sign(px[1] - px[0]), d2 = Math.sign(px[2] - px[1]);
    if (d1 * d2 >= 0) return [[p[0], p[1], d1], [p[1], p[2], d2]];
    if (Math.abs(px[2] - px[1]) < Math.abs(px[1] - px[0])) return [[p[0], p[2], d1], [p[2], p[1], d2]];
    return [[p[0], p[1], d1], [p[0], p[2], d2]];
  };
  const movers = (direction) => (el) => {
    const rows = NZ.rows(el, el.dataset.source);
    if (!rows) return;
    const n = rows.length, W = Math.max(260, el.clientWidth), sign = direction === 'up' ? -1 : 1;
    const list = rows.slice().sort((a, b) => sign * (Number(a.rank_change_2015_2026) - Number(b.rank_change_2015_2026))).slice(0, 10);
    const rowH = 30, top = 30, H = top + list.length * rowH + 4;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `The ten countries with the largest ${direction === 'up' ? 'gain' : 'loss'} in NeSNI-WHA rank from 2015 to 2026, with their rank in 2015, 2019 and 2026. Arrowheads show the direction of each move.`});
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
      for (const [a, b, dir] of legs(px)) { const head = arrowhead(direction, cy, a, b, dir); if (head) g.append(head); }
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

  // Median rank by region: one line per region across the three editions, named at the right.
  const regionChart = (el) => {
    const rows = NZ.rows(el, el.dataset.source);
    if (!rows) return;
    const total = rows.reduce((sum, r) => sum + Number(r.n), 0);
    const W = Math.max(260, el.clientWidth), top = 30, H = 300, base = H - 30;
    const data = rows.map((r) => {
      const ranks = YEARS.map((year) => Number(r['median_' + year])), change = ranks[0] - ranks[2];
      return {r, ranks, change, dir: NZ.dir(change)};
    });
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Median ${{region_summary_db: 'NeSNI-DB', region_summary_ncd: 'NeSNI-NCD'}[el.dataset.source] || 'NeSNI-WHA'} rank of each UN region in the 2015, 2019 and 2026 editions. ${data.map((d) => d.r.un_region + ': ' + d.ranks.join(', ')).join('. ')}.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    // A long region name takes two lines, so the plot keeps its width.
    const room = Math.max(92, W * 0.3);
    const wrap = (name) => {
      const words = name.split(' ');
      if (words.length < 2 || NZ.measure(svg, [name], 'strong') <= room) return [name];
      const head = (i) => words.slice(0, i).join(' ');
      let cut = 1;
      for (let i = 2; i < words.length; i++) if (Math.abs(head(i).length - name.length / 2) < Math.abs(head(cut).length - name.length / 2)) cut = i;
      return [head(cut), words.slice(cut).join(' ')];
    };
    for (const d of data) d.label = wrap(d.r.un_region);
    const x0 = 30, x2 = W - NZ.measure(svg, data.flatMap((d) => d.label), 'strong') - 40;
    const x = NZ.lin(YEARS[0], YEARS[2], x0, x2), y = NZ.lin(1, total, top, base), xs = YEARS.map(x);
    const points = (d) => d.ranks.map((rk, i) => xs[i] + ',' + y(rk)).join(' ');
    svg.append(s('text', {x: 0, y: 11}, 'Median rank'));
    for (const t of ticksFor(total)) {
      svg.append(s('line', {class: 'nz-grid', x1: x0, x2: x2, y1: y(t), y2: y(t)}));
      svg.append(s('text', {x: x0 - 8, y: y(t) + 3.5, 'text-anchor': 'end'}, t));
    }
    YEARS.forEach((year, i) => {
      svg.append(s('line', {class: 'nz-axis', x1: xs[i], x2: xs[i], y1: top - 6, y2: base + 6}));
      svg.append(s('text', {class: 'strong', x: xs[i], y: H - 8, 'text-anchor': 'middle'}, year));
    });
    const marks = s('g'), labels = s('g'), hover = s('g', {class: 'nz-hover'});
    for (const d of data) {
      marks.append(s('polyline', {class: 'nz-line hot ' + d.dir, points: points(d)}));
      d.ranks.forEach((rk, i) => marks.append(s('circle', {class: 'nz-pt nz-hotpt ' + d.dir, cx: xs[i], cy: y(rk), r: 4})));
    }
    // Names at the right, in 2026 order, nudged apart where two regions end close together.
    const ends = data.slice().sort((a, b) => a.ranks[2] - b.ranks[2]).map((d) => ({d, y: y(d.ranks[2]), h: d.label.length * 12}));
    ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + (ends[i - 1].h + e.h) / 2 + 2); });
    for (const e of ends) {
      labels.append(s('text', {x: x2 + 28, y: e.y + 3.5, 'text-anchor': 'end'}, e.d.ranks[2]));
      e.d.label.forEach((line, i) => labels.append(s('text', {class: 'strong', x: x2 + 34, y: e.y + 3.5 + (i - (e.d.label.length - 1) / 2) * 12}, line)));
    }
    svg.append(marks, labels, hover);

    let shown = null;
    const show = (d) => {
      if (d === shown) return;
      shown = d;
      hover.replaceChildren();
      svg.classList.toggle('nz-dim', !!d);
      if (!d) return;
      hover.append(s('polyline', {class: 'nz-line ' + d.dir, points: points(d)}));
      d.ranks.forEach((rk, i) => hover.append(s('circle', {class: 'nz-pt ' + d.dir, cx: xs[i], cy: y(rk), r: 5})));
    };
    const pick = (px, py) => {
      if (px > x2 + 6) return (ends.find((e) => Math.abs(e.y - py) <= e.h / 2 + 2) || {}).d || null;
      if (px < x0 - 6) return null;
      const i = px <= xs[1] ? 0 : 1, t = Math.max(0, Math.min(1, (px - xs[i]) / (xs[i + 1] - xs[i])));
      let best = null, bestGap = 12;
      for (const d of data) {
        const gap = Math.abs(y(d.ranks[i]) + (y(d.ranks[i + 1]) - y(d.ranks[i])) * t - py);
        if (gap < bestGap) { bestGap = gap; best = d; }
      }
      return best;
    };
    svg.addEventListener('pointermove', (evt) => {
      const box = svg.getBoundingClientRect(), k = W / box.width;
      const d = pick((evt.clientX - box.left) * k, (evt.clientY - box.top) * k);
      show(d);
      if (!d) return tip.hide();
      tip.show(evt, d.r.un_region, [['Countries', String(d.r.n)], ...YEARS.map((year, i) => [String(year), 'median rank ' + d.ranks[i]]), ['2015 to 2026', d.r.change_label]]);
    });
    svg.addEventListener('pointerleave', () => { show(null); tip.hide(); });
  };
  for (const name of ['fig-regions', 'fig-regions-db', 'fig-regions-ncd']) dash.draw(name, regionChart);

  // Rank agreement: rank in one edition against rank in a later one.
  // Two rankings of the same countries, one dot per country. o.x and o.y name the two rank fields.
  const agree = (o) => (el) => {
    const all = NZ.rows(el, o.source);
    if (!all) return;
    const rows = o.keep ? all.filter(o.keep) : all;
    const n = rows.length, W = Math.max(220, Math.min(el.clientWidth, 400));
    const left = 46, bottom = 40, plot = W - left - 12, H = plot + 14 + bottom;
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${o.about} for ${n} countries. Dots above the diagonal ${o.above} and dots below it ${o.below}.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    const x = NZ.lin(n, 1, left + 6, left + plot - 6), y = NZ.lin(n, 1, 14 + plot - 6, 14 + 6);
    // The two sides of the diagonal, lightly tinted: above it the rank improved, below it the rank worsened.
    const right = left + plot, floor = 14 + plot;
    svg.append(s('polygon', {class: 'nz-zone up', points: `${left},14 ${right},14 ${left},${floor}`}));
    svg.append(s('polygon', {class: 'nz-zone down', points: `${right},14 ${right},${floor} ${left},${floor}`}));
    for (const t of ticksFor(n)) {
      svg.append(s('line', {class: 'nz-grid', x1: x(t), x2: x(t), y1: 14, y2: 14 + plot}));
      svg.append(s('line', {class: 'nz-grid', x1: left, x2: left + plot, y1: y(t), y2: y(t)}));
      svg.append(s('text', {x: x(t), y: 14 + plot + 15, 'text-anchor': 'middle'}, t));
      svg.append(s('text', {x: left - 7, y: y(t) + 3.5, 'text-anchor': 'end'}, t));
    }
    svg.append(s('line', {class: 'nz-ref', x1: x(n), y1: y(n), x2: x(1), y2: y(1)}));
    svg.append(s('text', {x: left + plot / 2, y: H - 6, 'text-anchor': 'middle'}, o.xLabel));
    svg.append(s('text', {transform: `translate(12 ${14 + plot / 2}) rotate(-90)`, 'text-anchor': 'middle'}, o.yLabel));
    const pts = rows.map((r) => ({r, a: Number(r[o.x]), b: Number(r[o.y])})).map((p) => ({...p, cx: x(p.a), cy: y(p.b), change: p.a - p.b}));
    for (const p of pts) svg.append(s('circle', {class: 'nz-pt ' + NZ.dir(p.change), cx: p.cx, cy: p.cy, r: 3.5, style: 'stroke-width:1'}));
    const byChange = pts.slice().sort((p, q) => q.change - p.change), named = [];
    for (const [p, up] of [[byChange[0], true], [byChange[byChange.length - 1], false]]) {
      const w = NZ.measure(svg, [p.r.country], 'strong');
      const toLeft = up ? p.cx - 8 - w > left : p.cx + 8 + w > left + plot;
      const tx = toLeft ? p.cx - 8 : p.cx + 8, ty = p.cy + (up ? -4 : 11);
      named.push({x0: toLeft ? tx - w : tx, x1: toLeft ? tx : tx + w, y: ty});
      svg.append(s('text', {class: 'strong halo', x: tx, y: ty, 'text-anchor': toLeft ? 'end' : 'start'}, p.r.country));
    }
    // A label in the far corner of each side, moved inward until it is clear of dots and names.
    for (const [text, dir, step] of o.zones ? [[o.zones[0], 'up', 13], [o.zones[1], 'down', -13]] : []) {
      const w = NZ.measure(svg, ['▲ ' + text]), bx0 = dir === 'up' ? left + 8 : right - 8 - w, bx1 = bx0 + w;
      let by = dir === 'up' ? 14 + 16 : floor - 9;
      const busy = () => pts.some((p) => p.cx > bx0 - 6 && p.cx < bx1 + 6 && p.cy > by - 15 && p.cy < by + 8) || named.some((b) => b.x1 > bx0 - 4 && b.x0 < bx1 + 4 && Math.abs(b.y - by) < 13);
      for (let i = 0; i < 6 && busy(); i++) by += step;
      const label = s('text', {class: 'halo', x: bx0, y: by});
      label.append(s('tspan', {class: 'nz-mark ' + dir}, dir === 'up' ? '▲ ' : '▼ '), text);
      svg.append(label);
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
      tip.show(evt, best.r.country, o.lines(best, all));
    });
    svg.addEventListener('pointerleave', () => { focus.setAttribute('visibility', 'hidden'); tip.hide(); });
  };
  // Two editions of one version: above the diagonal the rank improved.
  const editions = (source, field, name, from, to) => agree({
    source, x: field + from, y: field + to, xLabel: 'Rank in ' + from, yLabel: 'Rank in ' + to,
    about: name + ' rank in ' + from + ' against rank in ' + to, above: 'improved in rank', below: 'worsened', zones: ['Rank improved', 'Rank worsened'],
    lines: (p) => [[String(from), 'rank ' + p.a], [String(to), 'rank ' + p.b], ['Change', NZ.places(p.change)]],
  });
  dash.draw('fig-agree-a', editions('nesni_wha', 'rank_wha_', 'NeSNI-WHA', 2015, 2019));
  dash.draw('fig-agree-b', editions('nesni_wha', 'rank_wha_', 'NeSNI-WHA', 2019, 2026));
  dash.draw('fig-agree-c', editions('nesni_wha', 'rank_wha_', 'NeSNI-WHA', 2015, 2026));
  dash.draw('fig-db-agree', editions('nesni_db', 'rank_db_', 'NeSNI-DB', 2019, 2026));
  for (const [v, name] of [['db', 'NeSNI-DB'], ['ncd', 'NeSNI-NCD']]) for (const [panel, from, to] of [['a', 2015, 2019], ['b', 2019, 2026], ['c', 2015, 2026]]) dash.draw('fig-bc-' + v + '-' + panel, editions('nesni_backcalc', 'rank_' + v + '_', name, from, to));

  // Two versions in 2026, among the countries in all three: above the diagonal the country ranks higher in the second version.
  // The dots fill the corners here, so the two sides are named in the legend and not inside the plot.
  const VERSION = {wha: 'NeSNI-WHA', db: 'NeSNI-DB', ncd: 'NeSNI-NCD'};
  const versions = (a, b) => agree({
    source: 'versions_2026', keep: (r) => r.in_all, x: 'pos_' + a, y: 'pos_' + b, xLabel: 'Rank in ' + VERSION[a], yLabel: 'Rank in ' + VERSION[b],
    about: 'Rank in ' + VERSION[a] + ' against rank in ' + VERSION[b] + ', 2026,', above: 'rank higher in ' + VERSION[b], below: 'rank lower',
    lines: (p, all) => [
      ...[a, b].map((v) => [VERSION[v], 'rank ' + p.r['rank_' + v + '_2026'] + ' of ' + all.filter((r) => r['rank_' + v + '_2026'] != null).length]),
      ['Among these ' + all.filter((r) => r.in_all).length, 'rank ' + p.a + ' and ' + p.b],
    ],
  });
  dash.draw('fig-ver-a', versions('wha', 'db'));
  dash.draw('fig-ver-b', versions('wha', 'ncd'));
  dash.draw('fig-ver-c', versions('db', 'ncd'));

  // Indicators: median and interquartile range of one indicator in each edition that used it.
  const indicator = (source, name) => (el) => {
    const rows = NZ.rows(el, source);
    if (!rows) return;
    const row = rows.find((r) => r.indicator === name);
    if (!row) return el.replaceChildren(NZ.h('p', 'nz-msg', '—'));
    const W = Math.max(180, el.clientWidth), H = 164, base = H - 24;
    const years = YEARS.filter((year) => row['median_' + year] != null);
    const svg = s('svg', {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${row.label}: median ${years.map((year) => row['median_' + year] + '% in ' + year + (row['back_' + year] ? ' (back-calculated)' : '')).join(', ')}.`});
    el.replaceChildren(svg);
    const tip = NZ.tip(el);
    // A single edition sits in the middle of the panel; two or three spread over its width.
    const x = years.length > 1 ? NZ.lin(years[0], years[years.length - 1], 28, W - 28) : () => W / 2;
    const y = NZ.lin(0, Math.max(...years.map((year) => row['q3_' + year])) * 1.12, base, 20);
    const at = (key) => years.map((year) => x(year) + ',' + y(row[key + '_' + year]));
    svg.append(s('line', {class: 'nz-axis', x1: 8, x2: W - 8, y1: base, y2: base}));
    if (years.length > 1) {
      svg.append(s('polygon', {class: 'nz-band c3', points: [...at('q3'), ...at('q1').reverse()].join(' ')}));
      svg.append(s('polyline', {class: 'nz-line hot c3', points: at('median').join(' ')}));
    } else {
      const top = y(row['q3_' + years[0]]);
      svg.append(s('rect', {class: 'nz-band c3', x: W / 2 - 14, width: 28, y: top, height: y(row['q1_' + years[0]]) - top, rx: 4}));
    }
    for (const year of years) {
      const cx = x(year), cy = y(row['median_' + year]);
      svg.append(s('circle', {class: 'nz-pt c3' + (row['back_' + year] ? ' open' : ''), cx, cy, r: 4.5, style: 'stroke-width:2'}));
      svg.append(s('text', {class: 'strong halo', x: cx, y: cy - 10, 'text-anchor': 'middle', style: 'font-size:12px'}, row['median_' + year].toFixed(1)));
      svg.append(s('text', {x: cx, y: H - 6, 'text-anchor': 'middle'}, year));
    }
    svg.addEventListener('pointermove', (evt) => {
      const box = svg.getBoundingClientRect(), px = ((evt.clientX - box.left) * W) / box.width;
      const year = years.reduce((best, v) => (Math.abs(x(v) - px) < Math.abs(x(best) - px) ? v : best));
      tip.show(evt, year + ' edition', [['Median', row['median_' + year].toFixed(1) + '%'], ['25th to 75th percentile', row['iqr_' + year] + '%'], ['Countries', row.n], ...(row['back_' + year] ? [['Edition', 'back-calculated']] : [])]);
    });
    svg.addEventListener('pointerleave', () => tip.hide());
  };
  for (const name of ['stunting', 'wasting', 'overweight', 'anemia', 'lbw', 'ebf']) dash.draw('ind-' + name, indicator('indicator_summary', name));
  for (const name of ['female_overweight', 'adult_overweight', 'diabetes', 'hypertension', 'cvd']) dash.draw('ind-' + name.replace('_', '-'), indicator('indicator_summary', name));
})();
