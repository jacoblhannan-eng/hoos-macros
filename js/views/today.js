// Today: daily totals vs targets + one list of everything eaten.
import { h, clear, put, openSheet, stepper, macroLine, nutritionTable, toast, emptyState, fmtQty } from '../ui.js';
import { getState, entriesFor, todayISO, shiftISO, updateEntry, removeEntry, addEntry } from '../store.js';
import { NUTRIENTS, BY_KEY, totals, effectiveTargets, fmt, unit } from '../nutrients.js';
import { starButton } from './favorites.js';
import { workoutsOn } from '../store.js';
import { workoutSummary, workoutBurn, splitName, nextSplit, openWorkoutLater, plural } from './workouts.js';

const ui = { date: null };

export function meter(key, value, target, { big = false, reported, count } = {}) {
  const def = BY_KEY[key];
  const pct = target ? value / target : 0;
  const limit = def.kind === 'limit';
  let state = 'progress', note = '';
  if (target) {
    if (limit && pct > 1) { state = 'over'; note = `⚠ ${fmt(value - target, key)} ${unit(key)} over limit`; }
    else if (limit) note = `${fmt(target - value, key)} ${unit(key)} under limit`;
    else if (def.kind === 'target' && pct > 1.1) { state = 'high'; note = `${fmt(value - target, key)} ${unit(key)} over target`; }
    else if (def.kind === 'target' && pct >= 0.9) { state = 'met'; note = '✓ on target'; }
    else if (pct >= 1) { state = 'met'; note = '✓ goal met'; }
    else note = `${fmt(target - value, key)} ${unit(key)} to go`;
  }
  const coverage = reported != null && count && reported < count ? ` · in ${reported} of ${count} foods` : '';
  return h('div', { class: `meter ${big ? 'big' : ''} ${state}` },
    h('div', { class: 'meter-top' },
      h('span', { class: 'meter-label', text: def.label }),
      h('span', { class: 'meter-val' }, h('b', { text: fmt(value, key) }), target ? ` / ${fmt(target, key)} ${unit(key)}` : ` ${unit(key)}`)),
    target ? h('div', { class: 'track', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': Math.round(target), 'aria-valuenow': Math.round(value), 'aria-label': def.label },
      h('div', { class: 'fill', style: { width: Math.min(100, pct * 100) + '%' } })) : null,
    (note || coverage) ? h('div', { class: 'meter-note', text: note + coverage }) : null);
}

function entrySheet(date, e, rerender) {
  let qty = e.qty;
  const live = h('div');
  const render = () => put(live, h('p', { class: 'big-macros' }, macroLine(e.n, qty)), nutritionTable(e.n, qty));
  render();
  const body = h('div', {},
    h('p', { class: 'muted', text: [e.place, e.serving].filter(Boolean).join(' · ') }),
    h('div', { class: 'field row' }, h('span', { class: 'label', text: 'Amount' }), stepper(qty, v => { qty = v; render(); })),
    live,
    h('div', { class: 'row gap', style: { marginTop: '10px' } }, starButton({ ...e, id: e.refId }, { qty: () => qty })));
  const sheet = openSheet(e.name, body, {
    footer: h('div', { class: 'foot-row' },
      h('button', { class: 'btn danger', onclick: () => { removeEntry(date, e.id); sheet.close(); toast('Removed'); rerender(); } }, 'Delete'),
      date !== todayISO() ? h('button', { class: 'btn', onclick: () => { addEntry(todayISO(), { ...e, id: e.refId }, qty); sheet.close(); toast('Logged again today'); } }, 'Log today') : null,
      h('button', { class: 'btn primary grow', onclick: () => { updateEntry(date, e.id, { qty }); sheet.close(); rerender(); } }, 'Save')),
  });
}

export function renderToday(root, go) {
  ui.date ||= todayISO();
  const draw = () => {
    clear(root);
    const st = getState();
    const isToday = ui.date === todayISO();
    const d = new Date(ui.date + 'T12:00:00');
    root.append(h('div', { class: 'date-nav' },
      h('button', { class: 'icon-btn', 'aria-label': 'Previous day', onclick: () => { ui.date = shiftISO(ui.date, -1); draw(); }, text: '‹' }),
      h('div', { class: 'date-label' }, h('b', { text: isToday ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'long' }) }),
        h('span', { class: 'muted small', text: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }) })),
      h('button', { class: 'icon-btn', 'aria-label': 'Next day', disabled: isToday, onclick: () => { ui.date = shiftISO(ui.date, 1); draw(); }, text: '›' })));
    if (!isToday) root.append(h('div', { class: 'center' }, h('button', { class: 'btn ghost small', onclick: () => { ui.date = todayISO(); draw(); } }, 'Back to today')));

    if (!st.profile) {
      root.append(h('div', { class: 'banner' }, 'Set up your profile so the app can work out your calorie, protein and fiber targets. ',
        h('button', { class: 'btn primary small', onclick: () => go('settings') }, 'Set up')));
    }
    const entries = entriesFor(ui.date);
    const { sum, reported, count } = totals(entries);
    const t = effectiveTargets(st);

    const main = h('section', { class: 'card' },
      meter('kcal', sum.kcal || 0, t.kcal, { big: true }),
      meter('protein', sum.protein || 0, t.protein, { big: true, reported: reported.protein, count }),
      meter('fiber', sum.fiber || 0, t.fiber, { big: true, reported: reported.fiber, count }));
    root.append(main);

    const macros = h('section', { class: 'card grid-meters' },
      ['carbs', 'fat', 'addedSugar', 'sodium', 'satFat', 'sugar'].map(k => meter(k, sum[k] || 0, BY_KEY[k].kind === 'info' ? null : t[k], { reported: reported[k], count })));
    root.append(macros);

    // workouts that day
    const lifts = workoutsOn(ui.date);
    if (lifts.length) {
      root.append(h('ul', { class: 'rows workout-strip' }, lifts.map(w => {
        const s = workoutSummary(w);
        return h('li', {}, h('button', { class: 'row-btn', onclick: () => { openWorkoutLater(w.id); go('workout'); } },
          h('span', { class: 'lift-icon', 'aria-hidden': 'true', text: '🏋️' }),
          h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: `${splitName(w.split)} workout` }),
            h('span', { class: 'row-sub', text: `${plural(s.exercises, 'exercise')} · ${plural(s.sets, 'set')} · ≈${Math.round(workoutBurn(w).kcal)} kcal burned` })),
          s.prs ? h('span', { class: 'pr-badge', text: `${s.prs} PR${s.prs > 1 ? 's' : ''}` }) : null,
          h('span', { class: 'row-add', 'aria-hidden': 'true', text: '›' })));
      })));
    } else if (isToday) {
      root.append(h('div', { class: 'workout-cta' },
        h('span', { class: 'muted small', text: 'No workout logged today.' }),
        h('button', { class: 'btn small', onclick: () => go('workout') }, `Start ${splitName(nextSplit())} day ›`)));
    }

    // the day's log
    const head = h('div', { class: 'section-head' }, h('h3', { text: `Food log${entries.length ? ` · ${entries.length}` : ''}` }));
    root.append(head);
    if (!entries.length) {
      root.append(emptyState(isToday ? 'Nothing logged yet today.' : 'Nothing logged this day.',
        isToday ? h('div', { class: 'row gap center wrap' },
          h('button', { class: 'btn primary', onclick: () => go('dining') }, 'Dining hall'),
          h('button', { class: 'btn', onclick: () => go('exchange') }, 'Meal exchange'),
          h('button', { class: 'btn', onclick: () => go('search') }, 'Search')) : null));
    } else {
      const sorted = [...entries].sort((a, b) => a.time - b.time);
      root.append(h('ul', { class: 'rows log' }, sorted.map(e => h('li', {},
        h('button', { class: 'row-btn', onclick: () => entrySheet(ui.date, e, draw) },
          h('span', { class: 'row-main' },
            h('span', { class: 'row-title', text: e.name }),
            h('span', { class: 'row-sub' }, [new Date(e.time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }), e.place, e.qty !== 1 ? `${fmtQty(e.qty)}× ${e.serving}` : e.serving].filter(Boolean).join(' · '))),
          h('span', { class: 'row-kcal' }, h('b', { text: fmt((e.n.kcal || 0) * e.qty, 'kcal') }), h('span', { class: 'muted small', text: e.n.protein != null ? `${fmt(e.n.protein * e.qty, 'protein')} g P` : '' })))))));
    }

    // micronutrients
    const micros = NUTRIENTS.filter(n => n.group === 'micro');
    const anyMicro = micros.some(m => reported[m.key]);
    root.append(h('details', { class: 'card micro' },
      h('summary', {}, h('span', { text: 'Micronutrients' }), h('span', { class: 'muted small', text: anyMicro ? '' : 'no data yet' })),
      h('p', { class: 'muted small', text: 'Dining hall data includes calcium, iron, vitamins A & C and cholesterol; Chick-fil-A publishes none. USDA foods have the full set. Each bar notes how many of the day\'s foods reported that nutrient, so read these as a floor.' }),
      h('div', { class: 'grid-meters' }, micros.map(m => meter(m.key, sum[m.key] || 0, BY_KEY[m.key].kind === 'info' ? null : t[m.key], { reported: reported[m.key] || 0, count })))));
  };
  draw();
}
