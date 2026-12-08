// Workouts: push / pull / legs splits, set-by-set logging (lb × reps), history, PRs, progress charts.
import { h, clear, put, openSheet, toast, segmented, emptyState, dragHandle, makeSortable } from '../ui.js';
import { getState, update, todayISO, newWorkout, getWorkout, saveWorkout, removeWorkout, setsDone } from '../store.js';
import { progressChart } from '../charts.js';

export const SPLITS = [
  { value: 'push', label: 'Push' },
  { value: 'pull', label: 'Pull' },
  { value: 'legs', label: 'Legs' },
];
const SPLIT_NAME = Object.fromEntries(SPLITS.map(s => [s.value, s.label]));
export const splitName = v => SPLIT_NAME[v] || v;
const ORDER = ['push', 'pull', 'legs'];

// Move an exercise within a split's list (also used by drag-to-reorder).
function moveExercise(split, from, to) {
  update(s => { const l = s.splits[split]; const [x] = l.splice(from, 1); l.splice(to, 0, x); });
}
const refocus = (list, i) => requestAnimationFrame(() => list.isConnected && list.children[i]?.querySelector('.drag-handle')?.focus());

const ui = { split: null, editing: null };
/** Open a workout in the editor (used from the Today tab). */
export function openWorkoutLater(id) { ui.editing = id; }

// ---- numbers ----
const isBW = name => getState().bodyweightLifts.includes(name);
const bodyLb = () => { const kg = getState().profile?.weightKg; return kg ? kg * 2.20462 : null; };
const loadOf = (name, set) => {
  if (set.w == null && !isBW(name)) return null;
  if (isBW(name)) { const bw = bodyLb(); return bw ? bw + (set.w || 0) : null; }
  return set.w;
};
// ---- calories burned (estimate) ----
// Two parts per set, both "net" (above what you'd burn sitting anyway):
//  1) lifting work: load × g × range of motion × reps, divided by ~25% muscle efficiency
//  2) session time: Compendium of Physical Activities code 02052 (resistance training,
//     multiple exercises, 8–15 reps) = 3.5 MET, i.e. 2.5 MET above rest, for the set + rest after it.
const ROM_M = { // approx. distance the weight travels per rep (m)
  'Bench-press': 0.42, 'Tricep pushdowns': 0.35, 'Skull crushers': 0.35, 'Lateral raises': 0.5, 'Weighted crunches': 0.15,
  'Pullups': 0.6, 'Lat-Pulldowns': 0.6, 'T-Bar Rows': 0.35, 'Preacher Curls': 0.4, 'Hammer Curls': 0.4, 'Rear Delt Fly': 0.5,
  'Hack Squat': 0.5, 'Leg Press': 0.45, 'Hamstring Curls': 0.35, 'Leg Extensions': 0.35, 'Calf Raises': 0.1,
};
const BODY_MOVES = { 'Hack Squat': 0.85 }; // share of body mass that also rises each rep
const EFFICIENCY = 0.25, SEC_PER_REP = 3, NET_MET = 2.5, KCAL_PER_J = 1 / 4184;
export const restMin = () => getState().settings.restMin ?? 2;
const bodyKg = () => getState().profile?.weightKg || null;
const romOf = name => ROM_M[name] ?? 0.4;
function setKcal(name, set) {
  const kg = bodyKg() || 70;
  let loadLb = isBW(name) ? kg * 2.20462 + (set.w || 0) : (set.w || 0) + (BODY_MOVES[name] || 0) * kg * 2.20462;
  const loadKg = Math.max(0, loadLb) / 2.20462;
  const workKcal = (loadKg * 9.81 * romOf(name) * set.reps) / EFFICIENCY * KCAL_PER_J;
  const minutes = (set.reps * SEC_PER_REP) / 60 + restMin();
  const timeKcal = NET_MET * kg * (minutes / 60);
  return { workKcal, timeKcal, minutes, loadKg };
}
export function workoutBurn(w) {
  let work = 0, time = 0, minutes = 0;
  for (const ex of w.exercises) for (const st of setsDone(ex)) { const k = setKcal(ex.name, st); work += k.workKcal; time += k.timeKcal; minutes += k.minutes; }
  return { kcal: work + time, work, time, minutes };
}
const exerciseBurn = ex => setsDone(ex).reduce((n, st) => { const k = setKcal(ex.name, st); return n + k.workKcal + k.timeKcal; }, 0);

export function burnExplainSheet(w, onChange) {
  const body = h('div');
  const draw = () => {
    const b = workoutBurn(w);
    const kg = bodyKg();
    // worked example: the heaviest-load set in this workout, or a sample bench set
    let ex = null;
    for (const e of w.exercises) for (const st of setsDone(e)) { const k = setKcal(e.name, st); if (!ex || k.loadKg > ex.k.loadKg) ex = { name: e.name, st, k }; }
    const kgUsed = kg || 70;
    put(body,
      h('div', { class: 'tiles' },
        h('div', { class: 'tile' }, h('div', { class: 'tile-label', text: 'Total' }), h('div', { class: 'tile-value', text: `${r0(b.kcal)} kcal` })),
        h('div', { class: 'tile' }, h('div', { class: 'tile-label', text: '① Lifting' }), h('div', { class: 'tile-value', text: `${r0(b.work)} kcal` })),
        h('div', { class: 'tile' }, h('div', { class: 'tile-label', text: '② Time' }), h('div', { class: 'tile-value', text: `${r0(b.time)} kcal` }), h('div', { class: 'muted small', text: `~${r0(b.minutes)} min` }))),
      h('h3', { class: 'sub-h', text: 'Per set' }),
      h('div', { class: 'card-flat' },
        h('p', { class: 'formula' }, '① Lifting = load × 9.81 × distance × reps ÷ 25% ÷ 4184'),
        h('p', { class: 'formula' }, `② Time = ${NET_MET} MET × body kg × (reps × ${SEC_PER_REP}s + rest) in hours`),
        h('p', { class: 'formula' }, 'Set total = ① + ②')),
      ex ? h('div', { class: 'card-flat' },
        h('p', { class: 'small' }, h('b', { text: `Example: ${ex.name} ${fmtSet(ex.name, ex.st)}` })),
        h('p', { class: 'formula small', text: `① ${r1(ex.k.loadKg)} kg × 9.81 × ${romOf(ex.name)} m × ${ex.st.reps} ÷ 0.25 ÷ 4184 = ${ex.k.workKcal.toFixed(1)} kcal` }),
        h('p', { class: 'formula small', text: `② ${NET_MET} × ${r1(kgUsed)} kg × ${ex.k.minutes.toFixed(2)} min ÷ 60 = ${ex.k.timeKcal.toFixed(1)} kcal` }),
        h('p', { class: 'formula small', text: `= ${(ex.k.workKcal + ex.k.timeKcal).toFixed(1)} kcal for this set` })) : null,
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Rest between sets' }),
        segmented([1, 1.5, 2, 3].map(v => ({ value: v, label: v === 1.5 ? '1½ min' : `${v} min` })), restMin(), v => { update(st => { st.settings.restMin = v; }); draw(); onChange?.(); }, 'Rest between sets')),
      h('ul', { class: 'muted small explain-list' },
        h('li', { text: 'Load is kg on the bar or stack. Pullups use your body weight plus added weight; Hack Squat adds most of your body weight because you move it too.' }),
        h('li', { text: 'Muscles turn only about a quarter of their energy into movement; the rest becomes heat. That is why ① divides by 25%.' }),
        h('li', { text: 'Most of the burn comes from ② (time), not from how heavy the weight is. Adding 10 lb to a set barely changes it; more sets or a longer session does.' }),
        h('li', { text: kg ? `Body weight: ${r0(kg * 2.20462)} lb from Settings.` : 'Body weight not set: using 70 kg (154 lb). Add yours in Settings.' }),
        h('li', { text: 'Net calories, above what you would burn sitting. Treat it as ±30%. It is not added to your calorie target, because your activity level in Settings already counts your training.' })));
  };
  draw();
  openSheet('Calories burned', body);
}

// Epley: 1RM ≈ load × (1 + reps / 30); a single rep is its own 1RM.
const e1rm = (load, reps) => (load > 0 && reps > 0 ? (reps === 1 ? load : load * (1 + reps / 30)) : null);
const r0 = v => Math.round(v);
const r1 = v => Math.round(v * 10) / 10;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sortW = (a, b) => a.date.localeCompare(b.date) || a.time - b.time;

export function fmtSet(name, set) {
  const reps = set.reps ?? '–';
  if (isBW(name)) {
    const w = set.w || 0;
    return (w === 0 ? 'BW' : w > 0 ? `BW+${r1(w)}` : `BW−${r1(-w)}`) + `×${reps}`;
  }
  return `${set.w != null ? r1(set.w) : '–'}×${reps}`;
}
const fmtDate = (iso, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, opts);

/** Every logged session of an exercise, oldest first: [{w (workout), sets}] */
function sessionsOf(name, { before } = {}) {
  const out = [];
  for (const w of [...getState().workouts].sort(sortW)) {
    if (before && sortW(w, before) >= 0) continue;
    for (const ex of w.exercises) if (ex.name === name) { const sets = setsDone(ex); if (sets.length) out.push({ w, sets }); }
  }
  return out;
}
function bestOf(name, sets) {
  let top = null, e1 = null, reps = 0, e1Set = null;
  for (const st of sets) {
    const l = loadOf(name, st);
    if (l != null && (top == null || l > loadOf(name, top) || (l === loadOf(name, top) && st.reps > top.reps))) top = st;
    const e = e1rm(l, st.reps);
    if (e != null && (e1 == null || e > e1)) { e1 = e; e1Set = st; }
    reps = Math.max(reps, st.reps || 0);
  }
  return { top, e1, e1Set, reps };
}
/** PR = beats every earlier session on est. 1RM, heaviest load, or (no load known) most reps. */
function prSets(name, workout, sets) {
  const prev = sessionsOf(name, { before: workout });
  if (!prev.length) return new Set();
  const all = prev.flatMap(p => p.sets);
  const pb = bestOf(name, all);
  const pTop = pb.top ? loadOf(name, pb.top) : null;
  const cur = bestOf(name, sets);
  const out = new Set();
  if (cur.e1 != null && pb.e1 != null && cur.e1 > pb.e1 + 1e-9) out.add(cur.e1Set);
  if (cur.top && pTop != null && loadOf(name, cur.top) > pTop) out.add(cur.top);
  if (cur.e1 == null && pb.e1 == null && cur.reps > pb.reps) out.add(sets.find(st => st.reps === cur.reps));
  return out;
}
export function workoutSummary(w) {
  const done = w.exercises.map(ex => ({ ex, sets: setsDone(ex) })).filter(x => x.sets.length);
  const prs = done.reduce((n, x) => n + prSets(x.ex.name, w, x.sets).size, 0);
  return { exercises: done.length, sets: done.reduce((n, x) => n + x.sets.length, 0), prs };
}
export function nextSplit() {
  const done = getState().workouts.filter(w => workoutSummary(w).sets).sort(sortW);
  const last = done[done.length - 1];
  return last ? ORDER[(ORDER.indexOf(last.split) + 1) % 3] : 'push';
}

// ---- exercise progress sheet ----
function exerciseSheet(name) {
  const sessions = sessionsOf(name);
  const body = h('div', {});
  if (!sessions.length) {
    body.append(h('p', { class: 'muted', text: 'No sets logged yet. Your progress chart, PRs and history show up here after your first workout.' }));
    openSheet(name, body); return;
  }
  const bw = isBW(name), bwKnown = !!bodyLb();
  const rows = sessions.map(s => ({ date: s.w.date, sets: s.sets, ...bestOf(name, s.sets) }));
  const allBest = bestOf(name, sessions.flatMap(s => s.sets));
  const useLoad = allBest.e1 != null;

  const tiles = h('div', { class: 'tiles' });
  const tile = (label, value, sub) => tiles.append(h('div', { class: 'tile' }, h('div', { class: 'tile-label', text: label }), h('div', { class: 'tile-value', text: value }), sub ? h('div', { class: 'muted small', text: sub }) : null));
  if (useLoad) {
    tile('Best est. 1RM', `${r0(allBest.e1)} lb`, fmtSet(name, allBest.e1Set));
    tile(bw ? 'Heaviest (total)' : 'Heaviest set', `${r0(loadOf(name, allBest.top))} lb`, fmtSet(name, allBest.top));
  } else tile('Most reps', String(allBest.reps), 'in one set');
  tile('Sessions', String(sessions.length), 'since ' + fmtDate(rows[0].date, { month: 'short', day: 'numeric' }));
  body.append(tiles);

  const series = useLoad
    ? [{ name: 'Est. 1RM', cls: 's1', values: rows.map(r => (r.e1 != null ? r1(r.e1) : null)) },
       { name: 'Top set', cls: 's2', values: rows.map(r => (r.top ? loadOf(name, r.top) : null)) }]
    : [{ name: 'Most reps', cls: 's1', values: rows.map(r => r.reps) }];
  body.append(h('section', { class: 'chart-card' },
    h('div', { class: 'legend' }, series.map(se => h('span', {}, h('span', { class: `sw sw-${se.cls}`, 'aria-hidden': 'true' }), se.name))),
    progressChart({ points: rows, series, label: `${name} progress`, formatValue: (v, se, i) => (useLoad ? (se.cls === 's2' ? fmtSet(name, rows[i].top) : `${r0(v)} lb`) : `${v} reps`) })));

  if (useLoad) {
    const st = allBest.e1Set, l = loadOf(name, st);
    body.append(h('details', { class: 'explain card-flat' },
      h('summary', { text: 'How est. 1RM is worked out' }),
      h('p', { class: 'formula' }, 'Est. 1RM = weight × (1 + reps ÷ 30)'),
      h('p', { class: 'formula small' }, st.reps === 1 ? `${r1(l)} lb × 1 rep = ${r1(l)} lb (a single is its own 1RM)`
        : `${r1(l)} × (1 + ${st.reps} ÷ 30) = ${r1(l)} × ${(1 + st.reps / 30).toFixed(2)} = ${r0(allBest.e1)} lb`),
      h('p', { class: 'muted small', text: 'This is the Epley formula. Each extra rep adds about 3.3% to the estimate, so it lets you compare a heavy set of 5 with a lighter set of 10. It is most reliable up to about 10 reps.' }),
      bw ? h('p', { class: 'muted small', text: `For ${name} the weight is your body weight (${r0(bodyLb())} lb, from Settings) plus any added weight.` }) : null));
  } else if (bw && !bwKnown) {
    body.append(h('p', { class: 'muted small', text: 'Add your weight in Settings to see estimated 1RM for bodyweight lifts.' }));
  }

  body.append(h('h3', { class: 'sub-h', text: 'History' }),
    h('table', { class: 'dtable' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Day' }), h('th', { text: 'Sets' }), useLoad ? h('th', { text: 'Est. 1RM' }) : null)),
      h('tbody', {}, [...rows].reverse().map(r => h('tr', {},
        h('td', { text: fmtDate(r.date, { month: 'short', day: 'numeric' }) }),
        h('td', { class: 'sets-cell', text: r.sets.map(st => fmtSet(name, st)).join(', ') }),
        useLoad ? h('td', { text: r.e1 != null ? `${r0(r.e1)} lb` : '—' }) : null)))));
  openSheet(name, body);
}

// ---- edit the exercise list of a split ----
function editSplitSheet(split, onDone) {
  const body = h('div');
  let first = true;
  const draw = () => {
    if (!first) onDone(); first = false;
    const list = getState().splits[split];
    const input = h('input', { class: 'input', placeholder: 'Add an exercise, e.g. Incline DB Press', enterKeyHint: 'done' });
    const addIt = () => {
      const v = input.value.trim(); if (!v) return;
      if (list.includes(v)) { toast('Already in the list'); return; }
      update(s => { s.splits[split].push(v); }); draw();
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') addIt(); });
    put(body,
      h('p', { class: 'muted small', text: 'Changes apply to new workouts. Past workouts keep what you logged.' }),
      makeSortable(h('ul', { class: 'rows edit-list' }, list.map((name, i) => h('li', {},
        h('div', { class: 'row-btn static' },
          dragHandle(name),
          h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: name }),
            h('label', { class: 'row-sub bw-toggle' }, h('input', { type: 'checkbox', checked: isBW(name), onchange: e => {
              update(s => { s.bodyweightLifts = e.target.checked ? [...new Set([...s.bodyweightLifts, name])] : s.bodyweightLifts.filter(x => x !== name); }); onDone();
            } }), ' Bodyweight lift')),
          h('button', { class: 'btn small icon danger', 'aria-label': `Remove ${name}`, onclick: () => { update(s => { s.splits[split].splice(i, 1); }); draw(); } }, '✕'))))),
        (from, to, { focus }) => { moveExercise(split, from, to); draw(); if (focus != null) refocus(body.querySelector('.edit-list'), focus); }),
      h('div', { class: 'row gap add-row' }, input, h('button', { class: 'btn primary', onclick: addIt }, 'Add')));
  };
  draw();
  const sheet = openSheet(`${splitName(split)} exercises`, body, { footer: h('button', { class: 'btn primary block', onclick: () => sheet.close() }, 'Done') });
}

// ---- add an exercise to the workout in progress ----
function addExerciseSheet(w, onAdded) {
  const st = getState();
  const known = [...new Set([...Object.values(st.splits).flat(), ...st.workouts.flatMap(x => x.exercises.map(e => e.name))])].sort();
  const input = h('input', { class: 'input', list: 'ex-names', placeholder: 'Exercise name' });
  const keep = h('input', { type: 'checkbox', checked: true });
  const sheet = openSheet('Add exercise', h('div', {},
    input, h('datalist', { id: 'ex-names' }, known.map(n => h('option', { value: n }))),
    h('label', { class: 'row gap check-row' }, keep, `Also add to my ${splitName(w.split)} list`)), {
    footer: h('button', { class: 'btn primary block', onclick: () => {
      const name = input.value.trim(); if (!name) { toast('Type an exercise name'); return; }
      saveWorkout(w.id, x => { if (!x.exercises.some(e => e.name === name)) x.exercises.push({ name, sets: [] }); });
      if (keep.checked) update(s => { if (!s.splits[w.split].includes(name)) s.splits[w.split].push(name); });
      sheet.close(); onAdded();
    } }, 'Add'),
  });
  setTimeout(() => input.focus(), 250);
}

// ---- workout editor ----
function exerciseCard(w, exIdx, redraw, onLive) {
  const ex = getWorkout(w.id).exercises[exIdx];
  const name = ex.name, bw = isBW(name);
  const prev = sessionsOf(name, { before: w });
  const last = prev[prev.length - 1];
  const card = h('section', { class: 'card ex-card' });
  const badges = [];
  const refreshPR = () => {
    const cur = getWorkout(w.id).exercises[exIdx];
    const done = setsDone(cur);
    const prs = prSets(name, w, done);
    cur.sets.forEach((st, i) => { if (badges[i]) badges[i].hidden = !prs.has(st); });
    const k = exerciseBurn(cur);
    kcalEl.textContent = k ? `≈ ${r0(k)} kcal` : '';
  };
  const kcalEl = h('span', { class: 'muted small ex-kcal' });
  const setRow = (st, i) => {
    const num = (key, attrs) => h('input', { class: 'input num', type: 'number', step: 'any', value: st[key] ?? '', ...attrs,
      oninput: e => {
        const v = e.target.value === '' ? null : Number(e.target.value);
        saveWorkout(w.id, x => { x.exercises[exIdx].sets[i][key] = Number.isFinite(v) ? v : null; });
        refreshPR(); onLive?.();
      } });
    const badge = h('span', { class: 'pr-badge', text: 'PR', hidden: true });
    badges[i] = badge;
    return h('div', { class: 'set-row' },
      h('span', { class: 'set-n', text: String(i + 1) }),
      num('w', { inputMode: bw ? 'text' : 'decimal', 'aria-label': `Set ${i + 1} ${bw ? 'added weight' : 'weight'} (lb)`, placeholder: bw ? '0' : 'lb' }),
      h('span', { class: 'x', 'aria-hidden': 'true', text: '×' }),
      num('reps', { inputMode: 'numeric', 'aria-label': `Set ${i + 1} reps`, placeholder: 'reps' }),
      badge,
      h('button', { class: 'icon-btn small-x', 'aria-label': `Delete set ${i + 1}`, onclick: () => { saveWorkout(w.id, x => { x.exercises[exIdx].sets.splice(i, 1); }); redraw(); } }, '✕'));
  };
  const sets = ex.sets;
  put(card,
    h('div', { class: 'ex-head' },
      h('button', { class: 'ex-name plain', onclick: () => exerciseSheet(name) }, h('h3', { text: name }), h('span', { class: 'muted small', text: 'Progress ›' })),
      kcalEl,
      h('button', { class: 'icon-btn small-x', 'aria-label': `Remove ${name} from this workout`, onclick: () => {
        if (sets.length && !confirm(`Remove ${name} and its ${sets.length} set(s) from this workout?`)) return;
        saveWorkout(w.id, x => { x.exercises.splice(exIdx, 1); }); redraw();
      } }, '✕')),
    h('p', { class: 'muted small last-time', text: last ? `Last time (${fmtDate(last.w.date, { month: 'short', day: 'numeric' })}): ${last.sets.map(st => fmtSet(name, st)).join(' · ')}` : 'First time logging this.' }),
    sets.length ? h('div', { class: 'set-head' }, h('span', { text: 'Set' }), h('span', { text: bw ? '+ lb' : 'lb' }), h('span'), h('span', { text: 'Reps' })) : null,
    sets.map(setRow),
    h('button', { class: 'btn small add-set', onclick: () => {
      const src = sets[sets.length - 1] || last?.sets[0] || { w: bw ? 0 : null, reps: null };
      saveWorkout(w.id, x => { x.exercises[exIdx].sets.push({ w: src.w, reps: src.reps }); });
      redraw();
    } }, '+ Add set'));
  refreshPR();
  return card;
}

function renderEditor(root, w) {
  const draw = () => {
    w = getWorkout(w.id);
    if (!w) { ui.editing = null; renderWorkouts(root); return; }
    const y = window.scrollY;
    clear(root);
    root.append(h('div', { class: 'toolbar' },
      h('button', { class: 'btn ghost', onclick: () => { ui.editing = null; renderWorkouts(root); } }, '‹ Workouts'),
      h('h2', { class: 'toolbar-title', text: `${splitName(w.split)} · ${fmtDate(w.date, { month: 'short', day: 'numeric' })}` })));
    const burnVal = h('b');
    const burnSub = h('span', { class: 'muted small' });
    const live = () => { const b = workoutBurn(getWorkout(w.id)); burnVal.textContent = `≈ ${r0(b.kcal)} kcal burned`; burnSub.textContent = b.kcal ? ` · ~${r0(b.minutes)} min` : ''; };
    root.append(h('button', { class: 'burn-bar', onclick: () => burnExplainSheet(getWorkout(w.id), live) },
      h('span', { 'aria-hidden': 'true', text: '🔥 ' }), burnVal, burnSub, h('span', { class: 'burn-how', text: 'How? ›' })));
    live();
    root.append(h('p', { class: 'muted small pad-x', text: 'Weights in lb. Tap “+ Add set”, then type weight × reps. It saves as you type.' }));
    w.exercises.forEach((_, i) => root.append(exerciseCard(w, i, draw, live)));
    root.append(h('div', { class: 'pad' }, h('button', { class: 'btn block', onclick: () => addExerciseSheet(w, draw) }, '+ Add exercise')));
    const date = h('input', { class: 'input slim', type: 'date', value: w.date, max: todayISO(), onchange: e => { if (e.target.value) { saveWorkout(w.id, x => { x.date = e.target.value; }); draw(); } } });
    root.append(h('div', { class: 'pad' },
      h('button', { class: 'btn primary block', onclick: () => {
        const s = workoutSummary(getWorkout(w.id));
        if (!s.sets) { removeWorkout(w.id); toast('Nothing logged, so the workout was discarded'); }
        else toast(`Saved: ${plural(s.sets, 'set')} · ≈${r0(workoutBurn(getWorkout(w.id)).kcal)} kcal${s.prs ? ` · ${s.prs} PR${s.prs > 1 ? 's' : ''} 🎉` : ''}`);
        ui.editing = null; renderWorkouts(root);
      } }, 'Finish workout'),
      h('details', { class: 'more-opts' }, h('summary', { text: 'More options' }),
        h('label', { class: 'field row' }, h('span', { class: 'label', text: 'Workout date' }), date),
        h('button', { class: 'btn danger block', onclick: () => {
          if (!confirm('Delete this workout?')) return;
          removeWorkout(w.id); ui.editing = null; toast('Workout deleted'); renderWorkouts(root);
        } }, 'Delete workout'))));
    window.scrollTo(0, y);
  };
  draw();
}

// ---- main tab ----
export function renderWorkouts(root) {
  clear(root);
  const st = getState();
  if (ui.editing) { const w = getWorkout(ui.editing); if (w) { renderEditor(root, w); return; } ui.editing = null; }
  ui.split ||= nextSplit();
  const split = ui.split;
  const today = todayISO();
  root.append(h('div', { class: 'pad-x' }, segmented(SPLITS.map(s => ({ ...s, label: s.label + (s.value === nextSplit() ? ' •' : '') })), split, v => { ui.split = v; renderWorkouts(root); }, 'Split')));

  const open = st.workouts.find(w => w.split === split && w.date === today);
  root.append(h('div', { class: 'pad' },
    h('button', { class: 'btn primary block big-btn', onclick: () => {
      const w = open || newWorkout(split);
      ui.editing = w.id; renderWorkouts(root); window.scrollTo(0, 0);
    } }, open ? `Continue today's ${splitName(split)} workout` : `+ Add a new ${splitName(split)} workout`),
    h('p', { class: 'muted small center', text: `• = next up in your rotation (${splitName(nextSplit())})` })));

  root.append(h('div', { class: 'section-head' }, h('h3', { text: `${splitName(split)} exercises` }),
    h('button', { class: 'btn small', onclick: () => editSplitSheet(split, () => renderWorkouts(root)) }, 'Edit')));
  root.append(h('p', { class: 'muted small pad-x', text: 'Drag ≡ to change the order. New workouts follow it.' }));
  const exList = makeSortable(h('ul', { class: 'rows sortable' }, st.splits[split].map(name => {
    const ss = sessionsOf(name);
    const last = ss[ss.length - 1];
    const best = ss.length ? bestOf(name, ss.flatMap(s => s.sets)) : null;
    return h('li', { class: 'drag-li' }, h('button', { class: 'row-btn', onclick: () => exerciseSheet(name) },
      h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: name }),
        h('span', { class: 'row-sub', text: last ? `Last ${fmtDate(last.w.date, { month: 'short', day: 'numeric' })}: ${last.sets.map(s => fmtSet(name, s)).join(' · ')}` : 'Not logged yet' })),
      best?.e1 != null ? h('span', { class: 'row-kcal' }, h('b', { text: `${r0(best.e1)}` }), h('span', { class: 'muted small', text: 'est. 1RM' })) : null),
      dragHandle(name));
  })), (from, to, { focus }) => {
    moveExercise(split, from, to);
    const y = window.scrollY; renderWorkouts(root); window.scrollTo(0, y);
    if (focus != null) refocus(root.querySelector('.rows.sortable'), focus);
  });
  root.append(exList);

  const past = st.workouts.filter(w => w.split === split && workoutSummary(w).sets).sort(sortW).reverse();
  root.append(h('div', { class: 'section-head' }, h('h3', { text: `${splitName(split)} history${past.length ? ` · ${past.length}` : ''}` })));
  if (!past.length) root.append(emptyState(`No ${splitName(split).toLowerCase()} workouts yet.`));
  else root.append(h('ul', { class: 'rows' }, past.slice(0, 30).map(w => {
    const s = workoutSummary(w);
    return h('li', {}, h('button', { class: 'row-btn', onclick: () => { ui.editing = w.id; renderWorkouts(root); window.scrollTo(0, 0); } },
      h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: fmtDate(w.date) }),
        h('span', { class: 'row-sub', text: `${plural(s.exercises, 'exercise')} · ${plural(s.sets, 'set')} · ≈${r0(workoutBurn(w).kcal)} kcal` })),
      s.prs ? h('span', { class: 'pr-badge', text: `${s.prs} PR${s.prs > 1 ? 's' : ''}` }) : null,
      h('span', { class: 'row-add', 'aria-hidden': 'true', text: '›' })));
  })));
}
