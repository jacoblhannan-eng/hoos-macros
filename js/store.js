// All personal data lives in this browser (localStorage). Nothing is uploaded.
const KEY = 'hoosmacros.v1';

const DEFAULT = {
  profile: null,               // {sex, age, heightCm, weightKg, activity, goal}
  targetOverrides: {},         // {kcal: 2400, ...}
  log: {},                     // {'2026-12-07': [entry, ...]}
  customFoods: [],             // [{id, name, serving, n}]
  recents: [],                 // [{...food snapshot}] newest first
  manualNutrition: {},         // {itemId: n} – for exchange items with no published numbers
  settings: { usdaKey: '' },
};

let state = load();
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
  save();
}
export function resetAll() { state = structuredClone(DEFAULT); save(); }
