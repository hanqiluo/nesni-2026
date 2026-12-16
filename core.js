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
          ...lines.map(([k, v, mark, note]) => {
            if (v == null) return NZ.h('div', mark || 'nz-tip-head', k);
            const row = NZ.h('div', 'nz-tip-row' + (mark ? ' ' + mark : ''));
            row.append(NZ.h('span', '', k), ...(note ? [NZ.h('i', '', note)] : []), NZ.h('b', '', v));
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
    description: 'Number of countries compared, and how many moved up, moved down or kept their NeSNI-WHA rank between the 2015 and 2026 editions, and how many moved ten or more places, in all, up and down.',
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
          up10: change.filter((c) => c >= 10).length,
          down10: change.filter((c) => c <= -10).length,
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

  dash.calc('indicator_summary', {
    title: 'Indicators: median and interquartile range by edition',
    description: 'Median and 25th to 75th percentile of each indicator across the countries with all three editions, using the values each edition used. The first six rows are the indicators of NeSNI-WHA; the last five are the additional indicators of NeSNI-DB and NeSNI-NCD. back_2015 and back_2019 mark the editions where the value is back-calculated: the edition did not use the indicator, and the value is the WHO estimate (GBD 2023 for cardiovascular disease) for 2010 or 2016. Improved is the number of countries with a better value in the 2026 edition than in the 2015 edition.',
    inputs: ['nesni_wha', 'nesni_backcalc'],
    fn: (wha, backcalc) => {
      const quantile = (values, p) => {
        const s = values.slice().sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i);
        return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
      };
      const round1 = (v) => Math.round(v * 10) / 10;
      // back: the editions in which the indicator is back-calculated.
      const summary = (countries, indicator, label, version, back) => {
        const row = {indicator, label, version, n: countries.length};
        for (const year of [2015, 2019, 2026]) {
          const values = countries.map((r) => Number(r[indicator + '_' + year]));
          for (const [key, p] of [['median', 0.5], ['q1', 0.25], ['q3', 0.75]]) row[key + '_' + year] = round1(quantile(values, p));
          row['iqr_' + year] = row['q1_' + year].toFixed(1) + ' to ' + row['q3_' + year].toFixed(1);
          row['back_' + year] = back.includes(year);
        }
        row.change = round1(row.median_2026 - row.median_2015);
        // Lower is better, except for exclusive breastfeeding.
        const better = indicator === 'ebf' ? 1 : -1;
        row.improved = countries.filter((r) => (Number(r[indicator + '_2026']) - Number(r[indicator + '_2015'])) * better > 0).length;
        return row;
      };
      return [
        summary(wha, 'stunting', 'Stunting, children under 5', 'NeSNI-WHA', []),
        summary(wha, 'wasting', 'Wasting, children under 5', 'NeSNI-WHA', []),
        summary(wha, 'overweight', 'Overweight, children under 5', 'NeSNI-WHA', []),
        summary(wha, 'anemia', 'Anemia, women 15 to 49 years', 'NeSNI-WHA', []),
        summary(wha, 'lbw', 'Low birthweight', 'NeSNI-WHA', []),
        summary(wha, 'ebf', 'Exclusive breastfeeding, infants 0 to 5 months', 'NeSNI-WHA', []),
        summary(backcalc, 'female_overweight', 'Overweight, women 18 and older', 'NeSNI-DB', [2015]),
        summary(backcalc, 'adult_overweight', 'Overweight, adults 18 and older', 'NeSNI-NCD', [2015, 2019]),
        summary(backcalc, 'diabetes', 'Diabetes, adults 18 and older', 'NeSNI-NCD', [2015, 2019]),
        summary(backcalc, 'hypertension', 'Hypertension, adults 30 to 79', 'NeSNI-NCD', [2015, 2019]),
        summary(backcalc, 'cvd', 'Cardiovascular disease, all ages', 'NeSNI-NCD', [2015, 2019]),
      ];
    },
  });

  dash.calc('region_summary', {
    title: 'Median rank by UN region and edition',
    description: 'Median NeSNI-WHA rank of the countries in each UN region, in each edition, rounded to a whole rank, with the change from 2015 to 2026 (positive when the median rank improved).',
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
        for (const year of [2015, 2019, 2026]) row['median_' + year] = Math.round(median(groups[un_region].map((r) => Number(r['rank_wha_' + year]))));
        row.change = row.median_2015 - row.median_2026;
        row.change_label = row.change > 0 ? 'Improved by ' + row.change : row.change < 0 ? 'Worsened by ' + -row.change : 'No change';
        return row;
      });
    },
  });

  // The same, for NeSNI-DB and NeSNI-NCD: the countries with all three editions, back-calculated editions included.
  dash.calc('region_summary_db', {
    title: 'NeSNI-DB: median rank by UN region and edition',
    description: 'Median NeSNI-DB rank of the countries in each UN region, in each edition, among the countries with all three editions (2015 back-calculated), rounded to a whole rank, with the change from 2015 to 2026 (positive when the median rank improved).',
    inputs: ['nesni_backcalc'],
    fn: (countries) => {
      const median = (values) => {
        const s = values.slice().sort((a, b) => a - b), m = (s.length - 1) / 2;
        return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
      };
      const groups = {};
      for (const r of countries) (groups[r.un_region] = groups[r.un_region] || []).push(r);
      return Object.keys(groups).sort().map((un_region) => {
        const row = {un_region, n: groups[un_region].length};
        for (const year of [2015, 2019, 2026]) row['median_' + year] = Math.round(median(groups[un_region].map((r) => Number(r['rank_db_' + year]))));
        row.change = row.median_2015 - row.median_2026;
        row.change_label = row.change > 0 ? 'Improved by ' + row.change : row.change < 0 ? 'Worsened by ' + -row.change : 'No change';
        return row;
      });
    },
  });

  dash.calc('region_summary_ncd', {
    title: 'NeSNI-NCD: median rank by UN region and edition',
    description: 'Median NeSNI-NCD rank of the countries in each UN region, in each edition, among the countries with all three editions (2015 and 2019 back-calculated), rounded to a whole rank, with the change from 2015 to 2026 (positive when the median rank improved).',
    inputs: ['nesni_backcalc'],
    fn: (countries) => {
      const median = (values) => {
        const s = values.slice().sort((a, b) => a - b), m = (s.length - 1) / 2;
        return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
      };
      const groups = {};
      for (const r of countries) (groups[r.un_region] = groups[r.un_region] || []).push(r);
      return Object.keys(groups).sort().map((un_region) => {
        const row = {un_region, n: groups[un_region].length};
        for (const year of [2015, 2019, 2026]) row['median_' + year] = Math.round(median(groups[un_region].map((r) => Number(r['rank_ncd_' + year]))));
        row.change = row.median_2015 - row.median_2026;
        row.change_label = row.change > 0 ? 'Improved by ' + row.change : row.change < 0 ? 'Worsened by ' + -row.change : 'No change';
        return row;
      });
    },
  });

  // Hypertension, 2015 to 2026: where the countries with a lower value are, and how many fell by less than 1 point (note under Table 3).
  dash.calc('hypertension_change', {
    title: 'Hypertension change by region, 2015 to 2026',
    description: 'Among the countries with all three editions: how many have a lower hypertension prevalence in 2026 than in 2015 (lower), how many of those fell by less than 1 percentage point (small), and the number of countries, those lower in Africa and those higher in Asia.',
    inputs: ['nesni_backcalc'],
    fn: (countries) => {
      const change = (r) => Math.round((Number(r.hypertension_2026) - Number(r.hypertension_2015)) * 10) / 10;
      const region = (name) => countries.filter((r) => r.un_region === name);
      const africa = region('Africa'), asia = region('Asia'), lower = countries.filter((r) => change(r) < 0);
      return [{lower: lower.length, small: lower.filter((r) => change(r) > -1).length, n_africa: africa.length, lower_africa: africa.filter((r) => change(r) < 0).length, n_asia: asia.length, higher_asia: asia.filter((r) => change(r) > 0).length}];
    },
  });

  dash.calc('backcalc_summary', {
    title: 'Three editions of each version: general trend',
    description: 'For NeSNI-WHA, NeSNI-DB and NeSNI-NCD among the countries with all three editions: the median score in each edition, how many countries score higher or lower in 2026 than in 2015, and the Spearman rank correlation between editions. NeSNI-DB 2015 and NeSNI-NCD 2015 and 2019 are back-calculated.',
    inputs: ['nesni_wha', 'nesni_backcalc'],
    fn: (wha, back) => {
      const median = (values) => {
        const s = values.slice().sort((a, b) => a - b), i = (s.length - 1) / 2;
        return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2;
      };
      const versions = [['wha', 'NeSNI-WHA', wha, 'None'], ['db', 'NeSNI-DB', back, '2015'], ['ncd', 'NeSNI-NCD', back, '2015 and 2019']];
      return versions.map(([id, name, rows, back_calculated]) => {
        const n = rows.length, score = (r, year) => Number(r[id + '_' + year]), rank = (r, year) => Number(r['rank_' + id + '_' + year]);
        const row = {id, name, back_calculated, n};
        for (const year of [2015, 2019, 2026]) row['median_' + year] = Math.round(median(rows.map((r) => score(r, year))) * 100) / 100;
        row.higher = rows.filter((r) => score(r, 2026) > score(r, 2015)).length;
        row.lower = rows.filter((r) => score(r, 2026) < score(r, 2015)).length;
        for (const [a, b] of [[2015, 2019], [2019, 2026], [2015, 2026]]) {
          const d2 = rows.reduce((sum, r) => sum + (rank(r, a) - rank(r, b)) ** 2, 0);
          row['spearman_' + a + '_' + b] = Math.round((1 - (6 * d2) / (n * (n * n - 1))) * 100) / 100;
        }
        return row;
      });
    },
  });

  dash.calc('index_overview', {
    title: 'Three versions of the index',
    description: 'The indicators common to all three versions (common) and the other indicators of each version (specific), the published and back-calculated editions, number of countries and score range of NeSNI-WHA, NeSNI-DB and NeSNI-NCD. n_three counts the countries with a score in all three editions, published or back-calculated; n counts those with a score in every published edition of that version.',
    inputs: ['nesni_wha', 'nesni_db', 'nesni_ncd', 'nesni_backcalc'],
    fn: (wha, db, ncd, back) => [
      {id: 'wha', name: 'NeSNI-WHA', specific: 'Low birthweight, exclusive breastfeeding in infants', editions: '2015, 2019, 2026', back_calculated: 'None', n_three: wha.length, n: wha.length, score_range: '0 to 6'},
      {id: 'db', name: 'NeSNI-DB', specific: 'Low birthweight, exclusive breastfeeding in infants, overweight in adult women', editions: '2019, 2026', back_calculated: '2015', n_three: back.length, n: db.length, score_range: '0 to 7'},
      {id: 'ncd', name: 'NeSNI-NCD', specific: 'Adult overweight, adult diabetes, adult hypertension, cardiovascular disease', editions: '2026', back_calculated: '2015, 2019', n_three: back.length, n: ncd.length, score_range: '0 to 8'},
    ].map((row) => ({common: 'Child stunting, child wasting, child overweight, anemia in women', ...row})), // the four indicators every version uses
  });

  dash.calc('versions_2026', {
    title: 'Rank and score of each country in the three versions, 2026',
    description: 'One row per country with a 2026 score in at least one version: its rank and score in NeSNI-WHA, NeSNI-DB and NeSNI-NCD. For the countries in all three versions (in_all), pos_wha, pos_db and pos_ncd give the rank among those countries only, so that two versions can be compared on the same footing.',
    inputs: ['nesni_wha', 'nesni_db', 'nesni_ncd'],
    fn: (wha, db, ncd) => {
      const by = (rows) => Object.fromEntries(rows.map((r) => [r.iso_code, r]));
      const W = by(wha), D = by(db), N = by(ncd);
      const value = (r, field) => (r ? Number(r[field]) : null);
      const rows = [...new Set([...ncd, ...db, ...wha].map((r) => r.iso_code))].map((code) => {
        const any = N[code] || D[code] || W[code];
        return {
          iso_code: code, country: any.country, un_region: any.un_region,
          rank_wha_2026: value(W[code], 'rank_wha_2026'), wha_2026: value(W[code], 'wha_2026'),
          rank_db_2026: value(D[code], 'rank_db_2026'), db_2026: value(D[code], 'db_2026'),
          rank_ncd_2026: value(N[code], 'rank_ncd_2026'), ncd_2026: value(N[code], 'ncd_2026'),
          in_all: Boolean(W[code] && D[code] && N[code]), pos_wha: null, pos_db: null, pos_ncd: null,
        };
      });
      const common = rows.filter((r) => r.in_all);
      for (const v of ['wha', 'db', 'ncd']) common.slice().sort((a, b) => a['rank_' + v + '_2026'] - b['rank_' + v + '_2026']).forEach((r, i) => { r['pos_' + v] = i + 1; });
      return rows;
    },
  });

  dash.calc('version_agreement', {
    title: 'Rank agreement between versions, 2026',
    description: 'Spearman rank correlation between two versions of the index in 2026, among the countries in all three versions. Each version is first ranked among those countries only.',
    inputs: ['nesni_wha', 'nesni_db', 'nesni_ncd'],
    fn: (wha, db, ncd) => {
      const by = (rows, field) => Object.fromEntries(rows.map((r) => [r.iso_code, Number(r[field])]));
      const rank = {wha: by(wha, 'rank_wha_2026'), db: by(db, 'rank_db_2026'), ncd: by(ncd, 'rank_ncd_2026')};
      const names = {wha: 'NeSNI-WHA', db: 'NeSNI-DB', ncd: 'NeSNI-NCD'};
      const common = Object.keys(rank.wha).filter((code) => code in rank.db && code in rank.ncd), n = common.length;
      const pos = {};
      for (const v in rank) pos[v] = Object.fromEntries(common.slice().sort((a, b) => rank[v][a] - rank[v][b]).map((code, i) => [code, i + 1]));
      return [['wha', 'db'], ['wha', 'ncd'], ['db', 'ncd']].map(([a, b]) => {
        const d2 = common.reduce((sum, code) => sum + (pos[a][code] - pos[b][code]) ** 2, 0);
        return {id: a + '_' + b, comparison: names[a] + ' vs ' + names[b], n, spearman: Math.round((1 - (6 * d2) / (n * (n * n - 1))) * 100) / 100};
      });
    },
  });

  dash.calc('rank_drivers', {
    title: 'What moved each rank, 2015 to 2026',
    description: 'Every country with, for each indicator, how much it gained or lost on the other countries between the 2015 and 2026 editions (why_stunting and so on). The indicator is turned into its dimension index with its lowest and highest values across the three editions, and the average index of the countries compared is subtracted; the value for 2026 minus the value for 2015 is the gain. The six gains add up to the change in the score of the country relative to the average country, which is what moves its rank.',
    inputs: ['nesni_wha', 'indicator_ranges'],
    fn: (countries, ranges) => {
      const IND = ['stunting', 'wasting', 'overweight', 'anemia', 'lbw', 'ebf'];
      const index = (r, k, y) => {
        const g = ranges.find((x) => x.indicator === k);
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
    title: 'General trend in scores',
    description: 'Summary of the scores in the country table: how many countries score higher or lower in a later edition, the median and quartiles in each edition, how many countries in the bottom and top half of the 2015 ranking score higher in 2026 and how many in the top half score lower, and how many of the six indicators improved at the median between 2015 and 2026, with the name and the 2015 and 2026 medians of any that did not.',
    inputs: ['nesni_wha'],
    fn: (countries) => {
      const IND = ['stunting', 'wasting', 'overweight', 'anemia', 'lbw', 'ebf'], YEARS = [2015, 2019, 2026];
      const quantile = (values, p) => {
        const s = values.slice().sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i);
        return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
      };
      const round2 = (v) => Math.round(v * 100) / 100;
      const scored = countries.map((r) => ({rank: Number(r.rank_wha_2015), 2015: Number(r.wha_2015), 2019: Number(r.wha_2019), 2026: Number(r.wha_2026)}));
      const higher = (a, b) => scored.filter((c) => c[b] > c[a]).length;
      const row = {n: countries.length, higher: higher(2015, 2026), lower: scored.filter((c) => c[2026] < c[2015]).length, higher_2015_2019: higher(2015, 2019), higher_2019_2026: higher(2019, 2026)};
      for (const y of YEARS) {
        const v = scored.map((c) => c[y]);
        row['median_' + y] = round2(quantile(v, 0.5));
        row['q1_' + y] = round2(quantile(v, 0.25));
        row['q3_' + y] = round2(quantile(v, 0.75));
      }
      // The two halves of the 2015 ranking: how many countries in each score higher in 2026.
      const bottom = scored.filter((c) => c.rank > countries.length / 2), top = scored.filter((c) => c.rank <= countries.length / 2);
      const rose = (half) => half.filter((c) => c[2026] > c[2015]).length;
      Object.assign(row, {n_bottom_half: bottom.length, higher_bottom_half: rose(bottom), n_top_half: top.length, higher_top_half: rose(top), lower_top_half: top.filter((c) => c[2026] < c[2015]).length});
      const names = {stunting: 'Child stunting', wasting: 'Child wasting', overweight: 'Child overweight', anemia: 'Anemia in women', lbw: 'Low birthweight', ebf: 'Exclusive breastfeeding in infants'};
      const med = (k, y) => quantile(countries.map((r) => Number(r[k + '_' + y])), 0.5);
      const worse = IND.filter((k) => (k === 'ebf' ? med(k, 2026) <= med(k, 2015) : med(k, 2026) >= med(k, 2015)));
      row.indicators = IND.length;
      row.indicators_improved = IND.length - worse.length;
      row.not_improved = worse.map((k) => names[k]).join(' and ');
      row.not_improved_medians = worse.map((k) => med(k, 2015).toFixed(1) + '% → ' + med(k, 2026).toFixed(1) + '%').join(' and ');
      return [row];
    },
  });

  const first = (where) => (rows) => rows.find(where);
  for (const [name, field] of [['sum-n', 'n'], ['sum-orig', 'n_original'], ['sum-up', 'up'], ['sum-down', 'down'], ['sum-same', 'same'], ['sum-moved10', 'moved10'], ['sum-up10', 'up10'], ['sum-down10', 'down10']]) NZ.text(name, 'summary', (rows) => rows[0]?.[field]);
  for (const [name, id] of [['rho-a', 'wha_2015_2019'], ['rho-b', 'wha_2019_2026'], ['rho-c', 'wha_2015_2026'], ['rho-db', 'db_2019_2026']]) NZ.text(name, 'rank_agreement', (rows) => { const r = rows.find((x) => x.id === id); return r ? Number(r.spearman).toFixed(2) : null; });
  NZ.text('rho-db-n', 'rank_agreement', (rows) => rows.find((x) => x.id === 'db_2019_2026')?.n);
  for (const id of ['wha_db', 'wha_ncd', 'db_ncd']) NZ.text('rho-' + id.replace('_', '-'), 'version_agreement', (rows) => rows.find((x) => x.id === id)?.spearman.toFixed(2));
  NZ.text('ver-n', 'version_agreement', (rows) => rows[0]?.n);
  for (const id of ['db', 'ncd']) for (const [panel, years] of [['a', '2015_2019'], ['b', '2019_2026'], ['c', '2015_2026']]) NZ.text('rho-bc-' + id + '-' + panel, 'backcalc_summary', (rows) => rows.find((x) => x.id === id)?.['spearman_' + years].toFixed(2));
  NZ.text('bc-n', 'backcalc_summary', (rows) => rows.find((x) => x.id === 'db')?.n);
  for (const [name, field] of [['hyp-lower', 'lower'], ['hyp-small', 'small'], ['hyp-africa', 'lower_africa'], ['hyp-africa-n', 'n_africa'], ['hyp-asia', 'higher_asia'], ['hyp-asia-n', 'n_asia']]) NZ.text(name, 'hypertension_change', (rows) => rows[0]?.[field]);
  for (const id of ['wha', 'db', 'ncd']) NZ.text('n-' + id, 'index_overview', (rows) => rows.find((x) => x.id === id)?.n);
  for (const kind of ['climb', 'fall']) {
    const row = first((r) => r.kind === kind);
    NZ.text(kind + '-change', 'extremes', (rows) => (row(rows) ? NZ.plain(row(rows).change) : null));
    NZ.text(kind + '-country', 'extremes', (rows) => row(rows)?.country);
    NZ.text(kind + '-from', 'extremes', (rows) => row(rows)?.rank_2015);
    NZ.text(kind + '-to', 'extremes', (rows) => row(rows)?.rank_2026);
  }
  for (const [name, field] of [['tr-higher', 'higher'], ['tr-lower', 'lower'], ['tr-higher-a', 'higher_2015_2019'], ['tr-higher-b', 'higher_2019_2026'], ['tr-ind', 'indicators_improved'], ['tr-ind-all', 'indicators'], ['tr-not-improved', 'not_improved'], ['tr-not-improved-medians', 'not_improved_medians']]) NZ.text(name, 'trend', (rows) => rows[0]?.[field]);
  for (const [name, field] of [['tr-bottom-higher', 'higher_bottom_half'], ['tr-bottom-n', 'n_bottom_half'], ['tr-top-higher', 'higher_top_half'], ['tr-top-n', 'n_top_half'], ['tr-top-lower', 'lower_top_half']]) NZ.text(name, 'trend', (rows) => rows[0]?.[field]);
  for (const indicator of ['stunting', 'ebf', 'lbw']) NZ.text('imp-' + indicator, 'indicator_summary', (rows) => rows.find((r) => r.indicator === indicator)?.improved);
})();
