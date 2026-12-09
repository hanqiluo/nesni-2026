// Small stand-in for the dashboard runtime the page was written for: it serves the data tables, the derived tables and the drawings.
(() => {
  const theme = new URLSearchParams(location.search).get('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
})();
window.dash = (() => {
  const DATA = window.NESNI_DATA || {}, calcs = {}, cache = {}, draws = {}, onData = [];
  const run = (name) => document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
    try { draws[name](el); } catch (e) { console.error('Could not draw ' + name, e); }
  });
  const api = {
    colors: ['var(--c1)', 'var(--c2)', 'var(--c3)'],
    data(id) {
      if (calcs[id]) {
        if (!cache[id]) cache[id] = calcs[id].fn(...calcs[id].inputs.map((input) => api.data(input).data));
        return {status: 'ok', data: cache[id]};
      }
      return DATA[id] ? {status: 'ok', data: DATA[id]} : {status: 'error', data: []};
    },
    calc(id, def) { calcs[id] = def; },
    draw(name, fn) { if (fn) draws[name] = fn; else run(name); },
    onData(fn) { onData.push(fn); fn(); },
  };
  const drawAll = () => { onData.forEach((fn) => fn()); Object.keys(draws).forEach(run); };
  document.addEventListener('DOMContentLoaded', drawAll);
  // Charts size themselves to their box, so redraw when the width changes (not on every scroll-driven height change on phones).
  let width = window.innerWidth, queued = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(drawAll);
  });
  return api;
})();
