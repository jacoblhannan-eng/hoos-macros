// Dining hall menus: Fresh Food Co + O-Hill, auto-switching to the current meal.
import { h, clear, put, openSheet, stepper, macroLine, nutritionTable, toast, segmented, emptyState } from '../ui.js';
import { addEntry, todayISO } from '../store.js';

const HALLS = [
  { key: 'fresh-food-company', label: 'Fresh Food Co' },
  { key: 'observatory-hill-dining-room', label: 'O-Hill' },
];

let menuCache = null;
let extrasCache = null;
// Standing items UVA Dine doesn't post online (e.g. soft serve), merged into every meal.
async function loadExtras() {
  if (extrasCache) return extrasCache;
  try { extrasCache = await (await fetch('data/extras.json', { cache: 'no-cache' })).json(); }
  catch { extrasCache = { locations: {} }; }
  return extrasCache;
}
let menuLoadedAt = 0;
export async function loadMenus(force = false) {
  if (menuCache && !force && Date.now() - menuLoadedAt < 10 * 60 * 1000) return menuCache;
  const res = await fetch('data/menus/latest.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('Menu file not found');
  menuCache = await res.json();
  menuLoadedAt = Date.now();
  return menuCache;
}

const toMin = s => { const [hh, mm] = s.split(':').map(Number); return hh * 60 + mm; };
const fmtTime = s => {
  let [hh, mm] = s.split(':').map(Number);
  const ap = hh >= 12 ? 'pm' : 'am'; hh = hh % 12 || 12;
  return mm ? `${hh}:${String(mm).padStart(2, '0')}${ap}` : `${hh}${ap}`;
};

// Pick the meal that's being served now, or the next one coming up today.
export function currentPeriod(loc, now = new Date()) {
  const periods = (loc?.periods || []).filter(p => p.name !== 'All Day');
  if (!periods.length) return loc?.periods?.[0]?.name || null;
  const t = now.getHours() * 60 + now.getMinutes();
  const windows = periods.map(p => ({ name: p.name, w: (loc.hours?.[p.name] || []).map(([a, b]) => [toMin(a), toMin(b)]) }));
  const open = windows.find(x => x.w.some(([a, b]) => t >= a && t < b));
  if (open) return open.name;
  const upcoming = windows.map(x => ({ name: x.name, start: Math.min(...x.w.map(([a]) => a).filter(a => a > t), Infinity) }))
    .filter(x => x.start < Infinity).sort((a, b) => a.start - b.start)[0];
  if (upcoming) return upcoming.name;
  return periods[periods.length - 1].name;
}

function periodHours(loc, name) {
  const w = loc.hours?.[name];
  return w?.length ? w.map(([a, b]) => `${fmtTime(a)}–${fmtTime(b)}`).join(', ') : '';
}

const ui = { hall: HALLS[0].key, period: null, auto: true, q: '', openStations: new Set() };

export function itemSheet(item, place, { onAdd } = {}) {
  let variant = item.variants?.length ? item.variants[0] : null;
  let qty = 1;
  const n = () => (variant ? variant.n : item.n);
  const serving = () => (variant ? variant.serving : item.serving) || '1 serving';
  const live = h('div');
  const render = () => {
    put(live, 
      h('p', { class: 'serving-line' }, `${serving()} × `, h('b', { text: String(qty) })),
      h('p', { class: 'big-macros' }, macroLine(n(), qty)),
      nutritionTable(n(), qty));
  };
  const body = h('div', {},
    item.desc ? h('p', { class: 'muted', text: item.desc }) : null,
    item.variants?.length > 1 ? h('div', { class: 'field' }, h('span', { class: 'label', text: 'Portion' }),
      segmented(item.variants.map((v, i) => ({ value: i, label: v.serving || `Option ${i + 1}` })), 0, i => {
        variant = item.variants[i];
        body.querySelectorAll('.seg button').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', String(j === i)); });
        render();
      }, 'Portion')) : null,
    h('div', { class: 'field row' }, h('span', { class: 'label', text: 'How much' }), stepper(qty, v => { qty = v; render(); })),
    live,
    item.allergens ? h('p', { class: 'muted small', text: item.allergens }) : null,
    item.source ? h('p', { class: 'muted small', text: 'Nutrition: ' + item.source }) : null);
  render();
  const sheet = openSheet(item.name, body, {
    footer: h('button', { class: 'btn primary block', onclick: () => {
      const food = { id: (variant?.id || item.id), name: item.name, place, source: 'dining', serving: serving(), n: n() };
      if (onAdd) onAdd(food, qty); else { addEntry(todayISO(), food, qty); toast(`Added ${item.name}`); }
      sheet.close();
    } }, 'Add to today'),
  });
}

function itemRow(item, place) {
  const n = item.n || {};
  return h('li', {},
    h('button', { class: 'row-btn', onclick: () => itemSheet(item, place) },
      h('span', { class: 'row-main' },
        h('span', { class: 'row-title', text: item.name }),
        h('span', { class: 'row-sub' }, item.serving ? `${item.serving} · ` : '', macroLine(n))),
      h('span', { class: 'row-add', 'aria-hidden': 'true', text: '+' })));
}

export async function renderDining(root) {
  clear(root);
  const status = h('div', { class: 'muted pad', text: 'Loading menus…' });
  root.append(status);
  let data;
  let extras = { locations: {} };
  try { [data, extras] = await Promise.all([loadMenus(), loadExtras()]); } catch (e) {
    put(root, emptyState("Couldn't load the dining menus. Check your connection and try again.",
      h('button', { class: 'btn', onclick: () => renderDining(root), text: 'Retry' })));
    return;
  }
  const draw = () => {
    clear(root);
    const loc = data.locations?.[ui.hall];
    const hallLabel = HALLS.find(x => x.key === ui.hall).label;
    root.append(h('div', { class: 'toolbar' },
      segmented(HALLS.map(x => ({ value: x.key, label: x.label })), ui.hall, v => { ui.hall = v; ui.auto = true; ui.openStations.clear(); draw(); }, 'Dining hall')));

    const today = todayISO();
    if (data.date !== today) {
      root.append(h('div', { class: 'banner warn' }, h('span', { 'aria-hidden': 'true', text: '⚠ ' }),
        `Today's menu hasn't synced yet. Showing the menu for ${new Date(data.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}.`));
    }
    if (!loc || !loc.periods?.length) {
      root.append(emptyState(`${hallLabel} has no menu posted for today.`));
      return;
    }
    if (ui.auto || !loc.periods.some(p => p.name === ui.period)) ui.period = currentPeriod(loc);
    const live = currentPeriod(loc);
    const chips = h('div', { class: 'chips', role: 'tablist', 'aria-label': 'Meal' });
    for (const p of loc.periods) {
      const on = p.name === ui.period;
      chips.append(h('button', { role: 'tab', class: 'chip' + (on ? ' on' : ''), 'aria-selected': String(on),
        onclick: () => { ui.period = p.name; ui.auto = false; ui.openStations.clear(); draw(); } },
        p.name, p.name === live && data.date === today ? h('span', { class: 'now-dot', text: 'now' }) : null));
    }
    root.append(chips);
    const hrs = periodHours(loc, ui.period);
    root.append(h('p', { class: 'muted small pad-x' }, `${hallLabel} · ${ui.period}${hrs ? ' · ' + hrs : ''}`));

    const search = h('input', { type: 'search', class: 'input', placeholder: `Filter ${ui.period.toLowerCase()} menu…`, value: ui.q,
      oninput: e => { ui.q = e.target.value; drawList(); } });
    root.append(h('div', { class: 'pad-x' }, search));

    const list = h('div', { class: 'stations' });
    root.append(list);
    const period = loc.periods.find(p => p.name === ui.period);
    const allDay = ui.period !== 'All Day' ? loc.periods.find(p => p.name === 'All Day') : null;
    const standing = (extras.locations?.[ui.hall] || []).map(s => ({ ...s, name: s.name + ' (always)' }));
    const stations = [...period.stations, ...(allDay ? allDay.stations.map(s => ({ ...s, name: s.name + ' (all day)', allDay: true })) : []), ...standing];

    function drawList() {
      clear(list);
      const q = ui.q.trim().toLowerCase();
      let shown = 0;
      for (const st of stations) {
        const items = q ? st.items.filter(i => i.name.toLowerCase().includes(q) || st.name.toLowerCase().includes(q)) : st.items;
        if (!items.length) continue;
        shown += items.length;
        const place = `${hallLabel} · ${st.name.replace(/ \((all day|always)\)$/, '')}`;
        const open = q || ui.openStations.has(st.name) || (stations.length <= 3);
        const details = h('details', { class: 'station', open },
          h('summary', {}, h('span', { text: st.name }), h('span', { class: 'count', text: String(items.length) })),
          st.note ? h('p', { class: 'muted small station-note', text: st.note }) : null,
          h('ul', { class: 'rows' }, items.map(i => itemRow(i, place))));
        details.addEventListener('toggle', () => { if (details.open) ui.openStations.add(st.name); else ui.openStations.delete(st.name); });
        list.append(details);
      }
      if (!shown) list.append(emptyState(q ? `Nothing matches “${ui.q}”.` : 'No items for this meal.'));
    }
    drawList();
    root.append(h('p', { class: 'muted small pad', text: `Menu from UVA Dine, synced ${new Date(data.generatedAt).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}. Portions are UVA Dine's posted serving sizes.` }));
  };
  draw();
}
