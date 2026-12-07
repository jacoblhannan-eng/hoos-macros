// Trends: daily chart per nutrient, weekly averages, table views.
import { h, clear, segmented, emptyState } from '../ui.js';
import { getState, todayISO, shiftISO, workoutsOn } from '../store.js';
import { splitName } from './workouts.js';
import { BY_KEY, totals, effectiveTargets, fmt, unit } from '../nutrients.js';
import { dailyChart } from '../charts.js';

const ui = { range: 30, key: 'kcal' };
const CHOICES = ['kcal', 'protein', 'fiber', 'carbs', 'fat', 'sugar', 'addedSugar', 'sodium'];

function dayTotals(range) {
  const st = getState();
  const end = todayISO();
  const out = [];
  for (let i = range - 1; i >= 0; i--) {
    const date = shiftISO(end, -i);
    const entries = st.log[date] || [];
    out.push({ date, logged: entries.length > 0, sum: totals(entries).sum });
  }
  return out;
}
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

function mondayOf(iso) {
  const d = new Date(iso + 'T12:00:00');
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return d.toISOString().slice(0, 10);
}

export function renderTrends(root) {
  clear(root);
  const st = getState();
  const t = effectiveTargets(st);
  // filters: one row, above everything they scope
  const select = h('select', { class: 'input slim', 'aria-label': 'Nutrient', onchange: e => { ui.key = e.target.value; renderTrends(root); } },
    CHOICES.map(k => h('option', { value: k, selected: k === ui.key, text: BY_KEY[k].label })));
  root.append(h('div', { class: 'filters' },
    segmented([{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }], ui.range, v => { ui.range = v; renderTrends(root); }, 'Range'),
    select));

  const days = dayTotals(ui.range);
  const logged = days.filter(d => d.logged);
  if (!logged.length) {
    root.append(emptyState('Log a few days of food to see trends here.'));
    return;
  }
  // stat tiles: averages over logged days
  const tiles = h('div', { class: 'tiles' });
  for (const k of ['kcal', 'protein', 'fiber']) {
    const avg = mean(logged.map(d => d.sum[k] || 0));
    const diff = avg - t[k];
    const pct = t[k] ? Math.round((avg / t[k]) * 100) : null;
    tiles.append(h('div', { class: 'tile' },
      h('div', { class: 'tile-label', text: `Avg ${BY_KEY[k].label.toLowerCase()}` }),
      h('div', { class: 'tile-value' }, fmt(avg, k), h('span', { class: 'tile-unit', text: ' ' + unit(k) })),
      pct != null ? h('div', { class: 'tile-delta muted small', text: `${pct}% of target (${diff >= 0 ? '+' : '−'}${fmt(Math.abs(diff), k)})` }) : null));
  }
  root.append(tiles);
  root.append(h('p', { class: 'muted small pad-x', text: `${logged.length} of ${ui.range} days logged. Days with nothing logged are left out of every average.` }));

  // chart
  const key = ui.key;
  const series = days.map(d => ({ date: d.date, value: d.logged ? (d.sum[key] || 0) : null }));
  const rolling = days.map((_, i) => {
    const win = days.slice(Math.max(0, i - 6), i + 1).filter(d => d.logged);
    return win.length ? mean(win.map(d => d.sum[key] || 0)) : null;
  });
  const target = BY_KEY[key].kind === 'info' ? null : t[key];
  const marks = days.map(d => { const w = workoutsOn(d.date); return w.length ? w.map(x => splitName(x.split)).join(' + ') + ' workout' : null; });
  const anyMarks = marks.some(Boolean);
  const fv = v => `${fmt(v, key)} ${unit(key)}`;
  root.append(h('section', { class: 'card chart-card' },
    h('h3', { text: `${BY_KEY[key].label} per day` }),
    h('div', { class: 'legend' },
      h('span', {}, h('span', { class: 'sw sw-bar', 'aria-hidden': 'true' }), 'Daily total'),
      h('span', {}, h('span', { class: 'sw sw-line', 'aria-hidden': 'true' }), '7-day average'),
      target ? h('span', {}, h('span', { class: 'sw sw-target', 'aria-hidden': 'true' }), BY_KEY[key].kind === 'limit' ? 'Limit' : 'Target') : null,
      anyMarks ? h('span', {}, h('span', { class: 'sw sw-mark', 'aria-hidden': 'true' }), 'Workout day') : null),
    dailyChart({ days: series, avg: rolling, target, label: BY_KEY[key].label, formatValue: fv, marks }),
    h('details', { class: 'table-view' }, h('summary', { text: 'Show as table' }),
      h('table', { class: 'dtable' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Day' }), h('th', { text: BY_KEY[key].label }), h('th', { text: '7-day avg' }), anyMarks ? h('th', { text: 'Workout' }) : null)),
        h('tbody', {}, [...days].reverse().map((d, i) => {
          const r = rolling[days.length - 1 - i];
          return h('tr', {}, h('td', { text: new Date(d.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) }),
            h('td', { text: d.logged ? fv(d.sum[key] || 0) : '—' }), h('td', { text: r != null ? fv(r) : '—' }),
            anyMarks ? h('td', { text: (marks[days.length - 1 - i] || '').replace(' workout', '') || '—' }) : null);
        }))))));

  // weekly averages
  const weeks = new Map();
  for (const d of logged) { const w = mondayOf(d.date); if (!weeks.has(w)) weeks.set(w, []); weeks.get(w).push(d); }
  const cols = ['kcal', 'protein', 'fiber', 'carbs', 'fat'];
  root.append(h('section', { class: 'card' },
    h('h3', { text: 'Weekly averages' }),
    h('p', { class: 'muted small', text: 'Per logged day, weeks starting Monday.' }),
    h('div', { class: 'table-scroll' }, h('table', { class: 'dtable' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Week of' }), h('th', { text: 'Days' }), cols.map(k => h('th', { text: k === 'kcal' ? 'kcal' : BY_KEY[k].label + ' (g)' })))),
      h('tbody', {}, [...weeks].sort((a, b) => b[0].localeCompare(a[0])).map(([w, ds]) => h('tr', {},
        h('td', { text: new Date(w + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) }),
        h('td', { text: String(ds.length) }),
        cols.map(k => {
          const v = mean(ds.map(d => d.sum[k] || 0));
          const off = t[k] && Math.abs(v / t[k] - 1) <= 0.1;
          return h('td', { class: off ? 'hit' : '', text: fmt(v, k) + (off ? ' ✓' : '') });
        }))))),
      h('p', { class: 'muted small', text: '✓ = within 10% of your target.' }))));
}
