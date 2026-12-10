(() => {
  const {h} = NZ;
  const fixed = (digits) => (v) => Number(v).toFixed(digits);
  const plain = (v) => v;
  // A row of cells: [value, format, class]. The row's key lets each cell be traced to its source.
  const tr = (key, cells) => {
    const row = h('tr');
    row.dataset.key = key;
    row.append(...cells.map(([v, format, cls], i) => h(i ? 'td' : 'th', cls || '', v == null ? '—' : (format || plain)(v))));
    return row;
  };
  const change = (v) => [Number(v), NZ.plain, 'chg ' + NZ.dir(Number(v))];
  const sortBy = (rows, col, asc) => {
    const text = typeof rows[0]?.[col] === 'string';
    return rows.slice().sort((a, b) => (text ? String(a[col]).localeCompare(String(b[col])) : Number(a[col]) - Number(b[col])) * (asc ? 1 : -1) || Number(a.rank_wha_2026) - Number(b.rank_wha_2026));
  };

  // Cells follow the fields named in the table's own header, so header and body cannot drift apart.
  const fields = (el) => [...el.closest('table').querySelectorAll('thead th[data-field]')].map((th) => th.dataset.field);

  const ranked = (pickTen) => (el) => {
    const rows = NZ.rows(el, 'nesni_wha');
    if (!rows) return;
    el.replaceChildren(...pickTen(sortBy(rows, 'rank_wha_2026', true)).map((r) => tr(r.iso_code, [[r.country], [r.rank_wha_2015], [r.rank_wha_2019], [r.rank_wha_2026], [r.wha_2015, fixed(2)], [r.wha_2019, fixed(2)], [r.wha_2026, fixed(2)]])));
  };
  dash.draw('tbl-top10', ranked((rows) => rows.slice(0, 10)));
  dash.draw('tbl-bottom10', ranked((rows) => rows.slice(-10)));

  dash.draw('tbl-indicators', (el) => {
    const rows = NZ.rows(el, 'indicator_summary');
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => tr(r.indicator, fields(el).map((field) => (/^median_/.test(field) ? [r[field], fixed(1)] : /^iqr_/.test(field) ? [r[field], plain, 'muted'] : field === 'change' ? [r.change, (v) => (v > 0 ? '+' : '') + v.toFixed(1)] : [r[field]])))));
  });

  dash.draw('tbl-regions', (el) => {
    const rows = NZ.rows(el, 'region_summary');
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => tr(r.un_region, [[r.un_region], [r.n], [r.median_2015], [r.median_2019], [r.median_2026], [r.change_label, plain, 'chg ' + NZ.dir(r.change)]])));
  });

  dash.draw('tbl-notscored', (el) => {
    const rows = NZ.rows(el, 'nesni_wha_not_scored');
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => tr(r.iso_code, [[r.country_published], [r.rank_wha_2015_of89], [r.rank_wha_2019_of89], [r.missing_2026, plain, 'l']])));
  });

  // Correlation matrix: one row per indicator, upper triangle only; stars sit in their own span so decimals line up.
  const CORR = ['anemia', 'lbw', 'overweight', 'ebf', 'wasting', 'female_overweight', 'adult_overweight', 'diabetes', 'hypertension'];
  dash.draw('tbl-corr', (el) => {
    const rows = NZ.rows(el, 'indicator_correlation');
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => {
      const row = h('tr');
      row.dataset.key = r.key;
      row.append(h('th', '', r.indicator), ...CORR.map((field) => {
        const td = h('td');
        const m = /^(-?[0-9.]+)([*]*)$/.exec(r[field] || '');
        if (m) td.append(m[1], h('span', 'stars', m[2]));
        return td;
      }));
      return row;
    }));
  });
  NZ.text('cor-n', 'indicator_correlation', (rows) => rows[0]?.n);

  const sort = {col: 'rank_wha_2026', asc: true};
  dash.draw('tbl-all', (el) => {
    const rows = NZ.rows(el, el.closest('table').dataset.source);
    if (!rows) return;
    const cell = (r, field) => (/^rank_change/.test(field) ? change(r[field]) : /^(wha|cs)_/.test(field) ? [r[field], fixed(2)] : field === 'un_region' ? [r[field], plain, 'l muted'] : [r[field]]);
    el.replaceChildren(...sortBy(rows, sort.col, sort.asc).map((r) => tr(r.iso_code, fields(el).map((field) => cell(r, field)))));
  });
  document.querySelectorAll('.nz-sort').forEach((button) =>
    button.addEventListener('click', () => {
      const col = button.dataset.sort;
      sort.asc = sort.col === col ? !sort.asc : !/change|wha_20|cs_20/.test(col) || /rank_wha/.test(col);
      sort.col = col;
      document.querySelectorAll('.nz-sort').forEach((other) => other.closest('th')?.setAttribute('aria-sort', other.dataset.sort === col ? (sort.asc ? 'ascending' : 'descending') : 'none'));
      dash.draw('tbl-all');
    })
  );
})();
