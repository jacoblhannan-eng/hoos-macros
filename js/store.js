// All personal data lives in this browser (localStorage). Nothing is uploaded.
const KEY = 'hoosmacros.v1';

const DEFAULT = {
  profile: null,               // {sex, age, heightCm, weightKg, activity, goal}
  targetOverrides: {},         // {kcal: 2400, ...}
  log: {},                     // {'2026-12-07': [entry, ...]}
  customFoods: [],             // [{id, name, serving, n}]
  recents: [],                 // [{...food snapshot}] newest first
  manualNutrition: {},         // {itemId: n} – for exchange items with no published numbers
  favorites: [],               // [{fid, kind: 'snack'|'exchange', name, place, serving, n, qty, parts, missing}]
  seeded: {},                  // one-time setup flags
  workouts: [],                // [{id, date, split, time, exercises: [{name, sets: [{w, reps}]}]}]  weights in lb
  splits: {
    push: ['Bench-press', 'Tricep pushdowns', 'Skull crushers', 'Lateral raises', 'Weighted crunches'],
    pull: ['Pullups', 'Lat-Pulldowns', 'T-Bar Rows', 'Preacher Curls', 'Hammer Curls', 'Rear Delt Fly'],
    legs: ['Hack Squat', 'Leg Press', 'Hamstring Curls', 'Leg Extensions', 'Calf Raises'],
  },
  bodyweightLifts: ['Pullups'], // weight field = added lb (0 = bodyweight, negative = assisted)
  settings: { usdaKey: '', restMin: 2 },
};

let state = load();
seedFavorites();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT);
    return { ...structuredClone(DEFAULT), ...JSON.parse(raw) };
  } catch {
    return structuredClone(DEFAULT);
  }
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  for (const fn of listeners) fn(state);
}

export const getState = () => state;
export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export function update(fn) { fn(state); save(); }

export function todayISO(d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export function shiftISO(iso, days) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return todayISO(d);
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function addEntry(date, food, qty = 1) {
  const entry = {
    id: uid(), time: Date.now(), qty,
    name: food.name, place: food.place || '', source: food.source || 'custom',
    serving: food.serving || '', n: food.n || {}, refId: food.id || null,
    parts: food.parts || undefined,
  };
  update(s => {
    (s.log[date] ||= []).push(entry);
    const snap = { id: food.id || entry.id, name: food.name, place: food.place, source: food.source, serving: food.serving, n: food.n, qty, parts: food.parts };
    s.recents = [snap, ...s.recents.filter(r => !(r.name === snap.name && r.place === snap.place))].slice(0, 40);
  });
  return entry;
}
export function updateEntry(date, id, patch) {
  update(s => { const e = (s.log[date] || []).find(x => x.id === id); if (e) Object.assign(e, patch); });
}
export function removeEntry(date, id) {
  update(s => {
    s.log[date] = (s.log[date] || []).filter(x => x.id !== id);
    if (!s.log[date].length) delete s.log[date];
  });
}
export function entriesFor(date) { return state.log[date] || []; }

export function exportJSON() { return JSON.stringify({ app: 'hoos-macros', version: 1, exportedAt: new Date().toISOString(), data: state }, null, 1); }
export function importJSON(text) {
  const parsed = JSON.parse(text);
  const data = parsed.data || parsed;
  if (!data || typeof data !== 'object' || !('log' in data)) throw new Error('Not a Hoos Macros backup file');
  state = { ...structuredClone(DEFAULT), ...data };
  seedFavorites();
  save();
}
export function resetAll() { state = structuredClone(DEFAULT); save(); }

// ---------- favorites ----------
const favKey = f => `${(f.name || '').toLowerCase()}|${(f.place || '').toLowerCase()}|${(f.serving || '').toLowerCase()}`;
export const favoriteKind = food => (food.source === 'exchange' ? 'exchange' : 'snack');
export function findFavorite(food) { return state.favorites.find(f => favKey(f) === favKey(food)); }
export function addFavorite(food, qty = 1) {
  const existing = findFavorite(food);
  if (existing) return existing;
  const fav = {
    fid: 'fav:' + uid(), kind: favoriteKind(food), name: food.name, place: food.place || '', source: food.source || 'custom',
    serving: food.serving || '', n: food.n || {}, qty, parts: food.parts, refId: food.id || null,
  };
  update(s => { s.favorites.push(fav); });
  return fav;
}
export function updateFavorite(fid, patch) { update(s => { const f = s.favorites.find(x => x.fid === fid); if (f) Object.assign(f, patch); }); }
export function removeFavorite(fid) { update(s => { s.favorites = s.favorites.filter(f => f.fid !== fid); }); }
export function moveFavorite(fid, dir) {
  update(s => {
    const i = s.favorites.findIndex(f => f.fid === fid); if (i < 0) return;
    const kind = s.favorites[i].kind;
    let j = i + dir;
    while (j >= 0 && j < s.favorites.length && s.favorites[j].kind !== kind) j += dir;
    if (j < 0 || j >= s.favorites.length) return;
    [s.favorites[i], s.favorites[j]] = [s.favorites[j], s.favorites[i]];
  });
}

// Snacks set up for this user on first run (label data: Open Food Facts).
function seedFavorites() {
  state.favorites ||= [];
  state.seeded ||= {};
  if (state.seeded.snacks1) return;
  state.favorites.push(
    { fid: 'fav:seed-granola', kind: 'snack', source: 'off', name: 'Kirkland Signature Soft & Chewy Granola Bar', place: 'Costco', serving: '1 bar (24 g)', qty: 1,
      n: { kcal: 100, protein: 1, carbs: 18, fat: 3, fiber: 1, sugar: 7, addedSugar: 7, sodium: 35, satFat: 1, transFat: 0, chol: 0, calcium: 15, potassium: 56 } },
    { fid: 'fav:seed-beefstick', kind: 'snack', source: 'custom', name: 'Costco beef stick', place: 'Costco', serving: '1 stick', qty: 1, n: {}, missing: true },
    { fid: 'fav:seed-fairlife', kind: 'snack', source: 'off', name: 'fairlife Nutrition Plan shake (30 g protein)', place: 'fairlife', serving: '1 bottle (11.5 fl oz)', qty: 1,
      n: { kcal: 150, protein: 30, carbs: 4, fat: 2.5, fiber: 1, sugar: 2, addedSugar: 0, sodium: 230, satFat: 1.5, chol: 25, calcium: 730, iron: 1.9, magnesium: 50, potassium: 460, vitA: 200, vitD: 5, b12: 1.4 } },
  );
  state.seeded.snacks1 = true;
  localStorage.setItem(KEY, JSON.stringify(state));
}

// ---- workouts ----
export function newWorkout(split, date = todayISO()) {
  const w = { id: uid(), date, split, time: Date.now(), exercises: state.splits[split].map(name => ({ name, sets: [] })) };
  update(s => { s.workouts.push(w); });
  return w;
}
export const getWorkout = id => state.workouts.find(w => w.id === id);
export function saveWorkout(id, fn) { update(s => { const w = s.workouts.find(x => x.id === id); if (w) fn(w); }); }
export function removeWorkout(id) { update(s => { s.workouts = s.workouts.filter(w => w.id !== id); }); }
export const setsDone = ex => ex.sets.filter(st => st.reps > 0);
export const workoutsOn = date => state.workouts.filter(w => w.date === date && w.exercises.some(e => setsDone(e).length));
