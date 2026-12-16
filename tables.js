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
  // Empty values go last whichever way the column is sorted; ties follow the table's own ranking.
  const sortBy = (rows, col, asc, tie) => {
    const text = typeof rows.find((r) => r[col] != null)?.[col] === 'string';
    const byTie = (a, b) => Number(a[tie]) - Number(b[tie]) || 0;
    return rows.slice().sort((a, b) => {
      if (a[col] == null || b[col] == null) return (a[col] == null) - (b[col] == null) || byTie(a, b);
      return (text ? String(a[col]).localeCompare(String(b[col])) : Number(a[col]) - Number(b[col])) * (asc ? 1 : -1) || byTie(a, b);
    });
  };

  // Cells follow the fields named in the table's own header, so header and body cannot drift apart.
  const fields = (el) => [...el.closest('table').querySelectorAll('thead th[data-field]')].map((th) => th.dataset.field);
  const cellOf = (r, field) =>
    /^rank_change/.test(field) ? change(r[field])
    : /^(wha|db|ncd)_20/.test(field) ? [r[field], fixed(2)]
    : field === 'un_region' ? [r[field], plain, 'l muted']
    : /overweight|diabetes|hypertension|cvd/.test(field) ? [r[field], fixed(1)]
    : [r[field]];
  const cells = (el, r) => tr(r.iso_code, fields(el).map((field) => cellOf(r, field)));

  // Some rows of a table, in the order of one of its fields.
  const listed = (source, order, pick) => (el) => {
    const rows = NZ.rows(el, source);
    if (!rows) return;
    el.replaceChildren(...pick(order(rows)).map((r) => cells(el, r)));
  };
  const byRank = (field) => (rows) => sortBy(rows, field, true, field);
  const byClimb = (rows) => sortBy(rows, 'rank_change_2019_2026', false, 'rank_db_2026');
  const first = (n) => (rows) => rows.slice(0, n), last = (n) => (rows) => rows.slice(-n);
  dash.draw('tbl-top10', listed('nesni_wha', byRank('rank_wha_2026'), first(10)));
  dash.draw('tbl-bottom10', listed('nesni_wha', byRank('rank_wha_2026'), last(10)));
  dash.draw('tbl-db-top10', listed('nesni_db', byRank('rank_db_2026'), first(10)));
  dash.draw('tbl-db-bottom10', listed('nesni_db', byRank('rank_db_2026'), last(10)));
  dash.draw('tbl-db-climbs', listed('nesni_db', byClimb, first(5)));
  dash.draw('tbl-db-falls', listed('nesni_db', byClimb, (rows) => rows.slice(-5).reverse()));
  dash.draw('tbl-ncd-top10', listed('nesni_ncd', byRank('rank_ncd_2026'), first(10)));
  dash.draw('tbl-ncd-bottom10', listed('nesni_ncd', byRank('rank_ncd_2026'), last(10)));
  for (const v of ['db', 'ncd']) {
    dash.draw('tbl-bc-' + v + '-top10', listed('nesni_backcalc', byRank('rank_' + v + '_2026'), first(10)));
    dash.draw('tbl-bc-' + v + '-bottom10', listed('nesni_backcalc', byRank('rank_' + v + '_2026'), last(10)));
  }

  dash.draw('tbl-bc-summary', (el) => {
    const rows = NZ.rows(el, 'backcalc_summary');
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => tr(r.id, fields(el).map((field) => (/^(median|spearman)_/.test(field) ? [r[field], fixed(2)] : field === 'back_calculated' ? [r[field], plain, 'l'] : [r[field]])))));
  });

  dash.draw('tbl-overview', (el) => {
    const rows = NZ.rows(el, 'index_overview');
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => tr(r.id, fields(el).map((field) => [r[field], plain, /^(common|specific)$/.test(field) ? 'text' : /editions|back_calculated/.test(field) ? 'l' : '']))));
  });

  // Indicator medians: the six NeSNI-WHA indicators, then the additional ones. A back-calculated median carries the class back.
  const indicators = (additional) => (el) => {
    const rows = NZ.rows(el, 'indicator_summary');
    if (!rows) return;
    const cell = (r, field) => (/^median_/.test(field) ? [r[field], fixed(1), r['back_' + field.slice(7)] ? 'back' : ''] : /^iqr_/.test(field) ? [r[field], plain, 'muted'] : field === 'change' ? [r.change, (v) => (v > 0 ? '+' : '') + v.toFixed(1)] : [r[field]]);
    el.replaceChildren(...rows.filter((r) => (r.version !== 'NeSNI-WHA') === additional).map((r) => tr(r.indicator, fields(el).map((field) => cell(r, field)))));
  };
  dash.draw('tbl-indicators', indicators(false));
  dash.draw('tbl-indicators-extra', indicators(true));

  // Median rank by region, one table per version.
  const regions = (source) => (el) => {
    const rows = NZ.rows(el, source);
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => tr(r.un_region, [[r.un_region], [r.n], [r.median_2015], [r.median_2019], [r.median_2026], [r.change_label, plain, 'chg ' + NZ.dir(r.change)]])));
  };
  dash.draw('tbl-regions', regions('region_summary'));
  dash.draw('tbl-regions-db', regions('region_summary_db'));
  dash.draw('tbl-regions-ncd', regions('region_summary_ncd'));

  dash.draw('tbl-notscored', (el) => {
    const rows = NZ.rows(el, 'nesni_wha_not_scored');
    if (!rows) return;
    el.replaceChildren(...rows.map((r) => tr(r.iso_code, [[r.country_published], [r.rank_wha_2015_of89], [r.rank_wha_2019_of89], [r.missing_2026, plain, 'l']])));
  });

  // Correlation matrix: one row per indicator, upper triangle only; stars sit in their own span so decimals line up.
  const CORR = ['anemia', 'lbw', 'overweight', 'ebf', 'wasting', 'female_overweight', 'adult_overweight', 'diabetes', 'hypertension', 'cvd'];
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

  // A table whose headings sort it. Each table keeps its own order.
  const sortable = (name, ranking) => {
    const table = document.querySelector('[data-draw=' + name + ']')?.closest('table');
    if (!table) return;
    const sort = {col: ranking, asc: true};
    dash.draw(name, (el) => {
      const rows = NZ.rows(el, table.dataset.source);
      if (!rows) return;
      el.replaceChildren(...sortBy(rows, sort.col, sort.asc, ranking).map((r) => cells(el, r)));
    });
    table.querySelectorAll('.nz-sort').forEach((button) =>
      button.addEventListener('click', () => {
        const col = button.dataset.sort;
        sort.asc = sort.col === col ? !sort.asc : !/change|^(wha|db|ncd)_20/.test(col);
        sort.col = col;
        table.querySelectorAll('.nz-sort').forEach((other) => other.closest('th')?.setAttribute('aria-sort', other.dataset.sort === col ? (sort.asc ? 'ascending' : 'descending') : 'none'));
        dash.draw(name);
      })
    );
  };
  sortable('tbl-all', 'rank_wha_2026');
  sortable('tbl-versions', 'rank_ncd_2026');
  sortable('tbl-bc-db-all', 'rank_db_2026');
  sortable('tbl-bc-ncd-all', 'rank_ncd_2026');
})();
