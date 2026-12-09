(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const NZ = (window.NZ = {});
  NZ.YEARS = [2015, 2019, 2026];
  NZ.s = (tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  };
  NZ.h = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  NZ.lin = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  NZ.dir = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'same');
  NZ.signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
  NZ.places = (n) => NZ.signed(n) + (Math.abs(n) === 1 ? ' place' : ' places');
  // Signed number for cells and tiles that are traced to a data value.
  NZ.plain = (n) => (n > 0 ? '+' + n : String(n));

  // Rows of a source, or null while it loads or after it failed (the element then says so).
  NZ.rows = (el, id) => {
    const d = dash.data(id);
    if (d.status === 'loading') return null;
    el.classList.remove('dash-skeleton');
    if (d.status === 'ok' && Array.isArray(d.data) && d.data.length) return d.data;
    const msg = d.status === 'error' ? 'This part did not load.' : '—';
    if (el.tagName === 'TBODY') {
      const td = NZ.h('td', 'l muted', msg);
      td.colSpan = 12;
      const tr = NZ.h('tr');
      tr.append(td);
      el.replaceChildren(tr);
    } else el.replaceChildren(NZ.h('p', 'nz-msg', msg));
    return null;
  };

  // One value in a sentence, tile or cell.
  NZ.text = (name, id, pick) =>
    dash.draw(name, (el) => {
      const d = dash.data(id);
      if (d.status === 'loading') return;
      el.classList.remove('dash-skeleton');
      const v = d.status === 'ok' && Array.isArray(d.data) ? pick(d.data) : null;
      el.textContent = v == null ? '—' : v;
    });

  NZ.tip = (box) => {
    const t = NZ.h('div', 'nz-tip');
    t.hidden = true;
    box.append(t);
    return {
      show(evt, title, lines) {
        t.replaceChildren(
          NZ.h('div', 'nz-tip-title', title),
          ...lines.map(([k, v, mark]) => {
            if (v == null) return NZ.h('div', mark || 'nz-tip-head', k);
            const row = NZ.h('div', 'nz-tip-row' + (mark ? ' ' + mark : ''));
            row.append(NZ.h('span', '', k), NZ.h('b', '', v));
            return row;
          })
        );
        t.hidden = false;
        const r = box.getBoundingClientRect();
        const x = evt.clientX - r.left, y = evt.clientY - r.top;
        t.style.left = Math.max(0, Math.min(x + 14, r.width - t.offsetWidth - 2)) + 'px';
        t.style.top = Math.max(0, y + 16 + t.offsetHeight > r.height ? y - t.offsetHeight - 12 : y + 16) + 'px';
      },
      hide() {
        t.hidden = true;
      },
    };
  };

  // Widest of some labels as drawn, in px.
  NZ.measure = (svg, labels, cls) => {
    const probe = NZ.s('text', {class: cls || ''});
    svg.append(probe);
    let w = 0;
    for (const label of labels) {
      probe.textContent = label;
      w = Math.max(w, probe.getComputedTextLength());
    }
    probe.remove();
    return w;
  };

  const setColors = () =>
    document.querySelectorAll('.nz').forEach((root) => {
      root.style.setProperty('--nz-up', dash.colors[0]);
      root.style.setProperty('--nz-down', dash.colors[1]);
      root.style.setProperty('--nz-c3', dash.colors[2]);
    });
  dash.onData(setColors);

  dash.calc('summary', {
    title: 'Rank movement, 2015 to 2026',
    description: 'Number of countries compared, and how many moved up, moved down or kept their NeSNI-WHA rank between the 2015 and 2026 editions.',
    inputs: ['nesni_wha', 'nesni_wha_not_scored'],
    fn: (countries, notScored) => {
      const change = countries.map((r) => Number(r.rank_change_2015_2026));
      return [
        {
          n: countries.length,
          n_original: countries.length + notScored.length,
          up: change.filter((c) => c > 0).length,
          down: change.filter((c) => c < 0).length,
          same: change.filter((c) => c === 0).length,
          moved10: change.filter((c) => Math.abs(c) >= 10).length,
        },
      ];
    },
  });

  dash.calc('extremes', {
    title: 'Largest climb and largest fall, 2015 to 2026',
    description: 'The country with the largest gain and the country with the largest loss in NeSNI-WHA rank between the 2015 and 2026 editions.',
    inputs: ['nesni_wha'],
    fn: (countries) => {
      const byChange = countries.slice().sort((a, b) => Number(b.rank_change_2015_2026) - Number(a.rank_change_2015_2026));
      const row = (kind, r) => ({kind, country: r.country, change: Number(r.rank_change_2015_2026), rank_2015: Number(r.rank_wha_2015), rank_2026: Number(r.rank_wha_2026)});
      return countries.length ? [row('climb', byChange[0]), row('fall', byChange[byChange.length - 1])] : [];
    },
  });

  dash.calc('direction', {
    title: 'Direction of rank change in the two intervals',
    description: 'Countries by whether their NeSNI-WHA rank moved up or down from 2015 to 2019 and from 2019 to 2026. The row named same counts countries with no change in at least one interval.',
    inputs: ['nesni_wha'],
    fn: (countries) => {
      const sign = (v) => (Number(v) > 0 ? 'up' : Number(v) < 0 ? 'down' : 'same');
      const count = {};
      for (const r of countries) {
        const first = sign(r.rank_change_2015_2019), second = sign(r.rank_change_2019_2026);
        const pattern = first === 'same' || second === 'same' ? 'same' : first + '_' + second;
        count[pattern] = (count[pattern] || 0) + 1;
      }
      return ['up_up', 'up_down', 'down_up', 'down_down', 'same'].map((pattern) => ({pattern, n: count[pattern] || 0}));
    },
  });

  dash.calc('indicator_summary', {
    title: 'Six indicators: median and interquartile range by edition',
    description: 'Median and 25th to 75th percentile of each indicator across the countries compared, using the values each edition used. Improved is the number of countries with a better value in the 2026 edition than in the 2015 edition.',
    inputs: ['nesni_wha'],
    fn: (countries) => {
      const quantile = (values, p) => {
        const s = values.slice().sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i);
        return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
      };
      const round1 = (v) => Math.round(v * 10) / 10;
      const labels = {stunting: 'Stunting, children under 5', wasting: 'Wasting, children under 5', overweight: 'Overweight, children under 5', anemia: 'Anemia, women 15 to 49 years', lbw: 'Low birthweight', ebf: 'Exclusive breastfeeding, 0 to 5 months'};
      return Object.keys(labels).map((indicator) => {
        const row = {indicator, label: labels[indicator]};
        for (const year of [2015, 2019, 2026]) {
          const values = countries.map((r) => Number(r[indicator + '_' + year]));
          row['median_' + year] = round1(quantile(values, 0.5));
          row['q1_' + year] = round1(quantile(values, 0.25));
          row['q3_' + year] = round1(quantile(values, 0.75));
          row['iqr_' + year] = row['q1_' + year].toFixed(1) + ' to ' + row['q3_' + year].toFixed(1);
        }
        row.change = round1(row.median_2026 - row.median_2015);
        const better = (r) => (indicator === 'ebf' ? Number(r.ebf_2026) > Number(r.ebf_2015) : Number(r[indicator + '_2026']) < Number(r[indicator + '_2015']));
        row.improved = countries.filter(better).length;
        row.n = countries.length;
        return row;
      });
    },
  });

  dash.calc('region_summary', {
    title: 'Median rank by UN region and edition',
    description: 'Median NeSNI-WHA rank of the countries in each UN region, in each edition.',
    inputs: ['nesni_wha'],
    fn: (countries) => {
      const median = (values) => {
        const s = values.slice().sort((a, b) => a - b), m = (s.length - 1) / 2;
        return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
      };
      const groups = {};
      for (const r of countries) (groups[r.un_region] = groups[r.un_region] || []).push(r);
      return Object.keys(groups).sort().map((un_region) => {
        const row = {un_region, n: groups[un_region].length};
        for (const year of [2015, 2019, 2026]) row['median_' + year] = median(groups[un_region].map((r) => Number(r['rank_wha_' + year])));
        return row;
      });
    },
  });

  dash.calc('country_scores', {
    title: 'Country scores on a common scale',
    description: 'Every country with its six indicators combined on one scale for all three editions. Each indicator is scaled to its lowest and highest value across the 2015, 2019 and 2026 editions among the countries compared; the six dimension indices are then summed as in the published index (cs_2015, cs_2019, cs_2026; range 0 to 6). The published scores scale each edition separately, so only these scores can be compared across editions.',
    inputs: ['nesni_wha'],
    fn: (countries) => {
      const IND = ['stunting', 'wasting', 'overweight', 'anemia', 'lbw', 'ebf'], YEARS = [2015, 2019, 2026];
      const range = {};
      for (const k of IND) {
        const all = countries.flatMap((r) => YEARS.map((y) => Number(r[k + '_' + y])));
        range[k] = [Math.min(...all), Math.max(...all)];
      }
      return countries.map((r) => {
        const row = {...r};
        for (const y of YEARS) {
          let total = 0;
          for (const k of IND) {
            const d = (Number(r[k + '_' + y]) - range[k][0]) / (range[k][1] - range[k][0]);
            total += k === 'ebf' ? d : 1 - d;
          }
          row['cs_' + y] = Math.round(total * 100) / 100;
        }
        row.cs_change = Math.round((row.cs_2026 - row.cs_2015) * 100) / 100;
        return row;
      });
    },
  });

  dash.calc('rank_drivers', {
    title: 'What moved each rank, 2015 to 2026',
    description: 'Every country with, for each indicator, how much it gained or lost on the other countries between the 2015 and 2026 editions (why_stunting and so on). In each edition the indicator is turned into its dimension index with the lowest and highest values of that edition, and the average index of the countries compared is subtracted; the value for 2026 minus the value for 2015 is the gain. The six gains add up to the change in the score of the country relative to the average country, which is what moves its rank.',
    inputs: ['nesni_wha', 'indicator_ranges'],
    fn: (countries, ranges) => {
      const IND = ['stunting', 'wasting', 'overweight', 'anemia', 'lbw', 'ebf'];
      const index = (r, k, y) => {
        const g = ranges.find((x) => x.indicator === k && Number(x.edition) === y);
        const d = (Number(r[k + '_' + y]) - g.min) / (g.max - g.min);
        return k === 'ebf' ? d : 1 - d;
      };
      const mean = (k, y) => countries.reduce((sum, r) => sum + index(r, k, y), 0) / countries.length;
      const out = countries.map((r) => ({...r}));
      for (const k of IND) {
        const m15 = mean(k, 2015), m26 = mean(k, 2026);
        for (const row of out) row['why_' + k] = Math.round((index(row, k, 2026) - m26 - (index(row, k, 2015) - m15)) * 1000) / 1000;
      }
      return out;
    },
  });

  dash.calc('trend', {
    title: 'General trend on a common scale',
    description: 'Summary of the common-scale scores (see Country scores on a common scale): how many countries score higher or lower in a later edition, the median and quartiles in each edition, the median gain of countries in the lower and upper half of the 2015 ranking, and how many of the six indicators improved at the median between 2015 and 2026.',
    inputs: ['nesni_wha'],
    fn: (countries) => {
      const IND = ['stunting', 'wasting', 'overweight', 'anemia', 'lbw', 'ebf'], YEARS = [2015, 2019, 2026];
      const quantile = (values, p) => {
        const s = values.slice().sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i);
        return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
      };
      const round2 = (v) => Math.round(v * 100) / 100;
      const range = {};
      for (const k of IND) {
        const all = countries.flatMap((r) => YEARS.map((y) => Number(r[k + '_' + y])));
        range[k] = [Math.min(...all), Math.max(...all)];
      }
      const scored = countries.map((r) => {
        const out = {rank: Number(r.rank_wha_2015)};
        for (const y of YEARS) {
          let total = 0;
          for (const k of IND) {
            const d = (Number(r[k + '_' + y]) - range[k][0]) / (range[k][1] - range[k][0]);
            total += k === 'ebf' ? d : 1 - d;
          }
          out[y] = Math.round(total * 1000) / 1000;
        }
        return out;
      });
      const higher = (a, b) => scored.filter((c) => c[b] > c[a]).length;
      const row = {n: countries.length, higher: higher(2015, 2026), lower: scored.filter((c) => c[2026] < c[2015]).length, higher_2015_2019: higher(2015, 2019), higher_2019_2026: higher(2019, 2026)};
      for (const y of YEARS) {
        const v = scored.map((c) => c[y]);
        row['median_' + y] = round2(quantile(v, 0.5));
        row['q1_' + y] = round2(quantile(v, 0.25));
        row['q3_' + y] = round2(quantile(v, 0.75));
      }
      const gain = (inHalf) => round2(quantile(scored.filter(inHalf).map((c) => c[2026] - c[2015]), 0.5));
      row.gain_lower_half = gain((c) => c.rank > countries.length / 2);
      row.gain_upper_half = gain((c) => c.rank <= countries.length / 2);
      const names = {stunting: 'Stunting', wasting: 'Wasting', overweight: 'Childhood overweight', anemia: 'Anemia', lbw: 'Low birthweight', ebf: 'Exclusive breastfeeding'};
      const med = (k, y) => quantile(countries.map((r) => Number(r[k + '_' + y])), 0.5);
      const worse = IND.filter((k) => (k === 'ebf' ? med(k, 2026) <= med(k, 2015) : med(k, 2026) >= med(k, 2015)));
      row.indicators = IND.length;
      row.indicators_improved = IND.length - worse.length;
      row.not_improved = worse.map((k) => names[k]).join(' and ');
      return [row];
    },
  });

  const first = (where) => (rows) => rows.find(where);
  const lead = first((r) => Number(r.rank_wha_2026) === 1);
  NZ.text('lead-country', 'nesni_wha', (rows) => lead(rows)?.country);
  NZ.text('lead-2015', 'nesni_wha', (rows) => lead(rows)?.rank_wha_2015);
  NZ.text('lead-2019', 'nesni_wha', (rows) => lead(rows)?.rank_wha_2019);
  for (const [name, field] of [['sum-n', 'n'], ['sum-orig', 'n_original'], ['sum-up', 'up'], ['sum-down', 'down'], ['sum-same', 'same'], ['sum-moved10', 'moved10']]) NZ.text(name, 'summary', (rows) => rows[0]?.[field]);
  for (const [name, id] of [['rho-a', 'wha_2015_2019'], ['rho-b', 'wha_2019_2026'], ['rho-c', 'wha_2015_2026'], ['rho-db', 'db_2019_2026']]) NZ.text(name, 'rank_agreement', (rows) => { const r = rows.find((x) => x.id === id); return r ? Number(r.spearman).toFixed(2) : null; });
  NZ.text('rho-db-n', 'rank_agreement', (rows) => rows.find((x) => x.id === 'db_2019_2026')?.n);
  for (const kind of ['climb', 'fall']) {
    const row = first((r) => r.kind === kind);
    NZ.text(kind + '-change', 'extremes', (rows) => (row(rows) ? NZ.plain(row(rows).change) : null));
    NZ.text(kind + '-country', 'extremes', (rows) => row(rows)?.country);
    NZ.text(kind + '-from', 'extremes', (rows) => row(rows)?.rank_2015);
    NZ.text(kind + '-to', 'extremes', (rows) => row(rows)?.rank_2026);
  }
  for (const pattern of ['up_up', 'up_down', 'down_up', 'down_down', 'same']) NZ.text('dir-' + pattern.replace('_', '-'), 'direction', (rows) => rows.find((r) => r.pattern === pattern)?.n);
  for (const [name, field] of [['tr-higher', 'higher'], ['tr-lower', 'lower'], ['tr-higher-a', 'higher_2015_2019'], ['tr-higher-b', 'higher_2019_2026'], ['tr-ind', 'indicators_improved'], ['tr-ind-all', 'indicators'], ['tr-not-improved', 'not_improved']]) NZ.text(name, 'trend', (rows) => rows[0]?.[field]);
  for (const year of NZ.YEARS) NZ.text('tr-med-' + year, 'trend', (rows) => rows[0]?.['median_' + year].toFixed(2));
  for (const [name, field] of [['tr-gain-low', 'gain_lower_half'], ['tr-gain-high', 'gain_upper_half']]) NZ.text(name, 'trend', (rows) => (rows[0] ? (rows[0][field] > 0 ? '+' : '') + rows[0][field].toFixed(2) : null));
  for (const indicator of ['stunting', 'ebf', 'lbw']) NZ.text('imp-' + indicator, 'indicator_summary', (rows) => rows.find((r) => r.indicator === indicator)?.improved);
})();
