// Meal exchange spots: combo builder per exchange option.
import { h, clear, put, openSheet, stepper, macroLine, nutritionTable, toast, emptyState, fmtQty } from '../ui.js';
import { addEntry, todayISO, getState, update, findFavorite, addFavorite } from '../store.js';
import { loadMenus } from './dining.js';
import { add, scale, NUTRIENTS } from '../nutrients.js';
import { favoritesSection } from './favorites.js';

let exchangeData = null;
async function loadExchanges() {
  if (!exchangeData) {
    const res = await fetch('data/exchanges.json', { cache: 'no-cache' });
    exchangeData = await res.json();
  }
  return exchangeData;
}

const ui = { loc: null };

// Items with no published nutrition can be filled in once and remembered.
function withManual(item) {
  if (!item.missing) return item;
  const m = getState().manualNutrition[item.id];
  return m ? { ...item, n: m, missing: false, manual: true } : item;
}

function manualForm(item, onSaved, link) {
  const fields = ['kcal', 'protein', 'fiber', 'carbs', 'fat', 'sugar', 'sodium'];
  const current = getState().manualNutrition[item.id] || {};
  const inputs = {};
  const body = h('div', {},
    h('p', { class: 'muted', text: `Enter the numbers for “${item.name}” once and they'll be used every time you log it.` }),
    link ? h('p', {}, h('a', { href: link, target: '_blank', rel: 'noopener', text: 'Open the official nutrition guide ↗' })) : null,
    h('div', { class: 'grid2' }, fields.map(k => {
      const def = NUTRIENTS.find(n => n.key === k);
      inputs[k] = h('input', { class: 'input', type: 'number', inputMode: 'decimal', min: 0, step: 'any', value: current[k] ?? '' });
      return h('label', { class: 'field' }, h('span', { class: 'label', text: `${def.label} (${def.unit})` }), inputs[k]);
    })));
  const sheet = openSheet('Nutrition for ' + item.name, body, {
    footer: h('button', { class: 'btn primary block', onclick: () => {
      const n = {};
      for (const k of fields) { const v = parseFloat(inputs[k].value); if (Number.isFinite(v)) n[k] = v; }
      if (n.kcal == null) { toast('Calories are required'); return; }
      update(s => { s.manualNutrition[item.id] = n; });
      sheet.close(); onSaved();
    } }, 'Save'),
  });
}

function builderSheet(loc, option, ex, liveItems) {
  const drinks = ex.shared.drinks;
  const slots = option.slots.map(s => ({ ...s, items: (s.ref === 'drinks' ? drinks : s.items || []) }));
  if (option.live) slots.unshift({ label: "Today's ingredients", live: true, multi: true, min: 0, max: 99, items: liveItems || [] });
  // picks: per slot, Map(itemId -> qty)
  const picks = slots.map(s => {
    const m = new Map();
    if (!s.multi && s.min >= 1 && s.items.length === 1) m.set(s.items[0].id, 1);
    if (s.ref === 'drinks') m.set('drink-water', 1);
    return m;
  });
  const totalBox = h('div', { class: 'build-total' });
  const body = h('div', { class: 'builder' });

  const itemById = (slot, id) => slot.items.find(i => i.id === id);
  const computeTotal = () => {
    let n = {}; const parts = []; let incomplete = false;
    slots.forEach((s, i) => {
      for (const [id, q] of picks[i]) {
        const it = withManual(itemById(s, id));
        if (!it) continue;
        if (it.missing) incomplete = true;
        n = add(n, scale(it.n, q));
        if (it.id !== 'drink-water') parts.push({ name: it.name, qty: q, n: it.n });
      }
    });
    return { n, parts, incomplete };
  };
  const renderTotal = () => {
    const { n, incomplete } = computeTotal();
    put(totalBox, h('div', {}, macroLine(n)),
      incomplete ? h('div', { class: 'small warn-text' }, h('span', { 'aria-hidden': 'true', text: '⚠ ' }), 'Part of this meal has no nutrition yet: tap it to enter it.') : null);
  };

  const draw = () => {
    clear(body);
    if (loc.note) body.append(h('p', { class: 'muted small', text: loc.note }));
    slots.forEach((slot, si) => {
      const sec = h('section', { class: 'slot' });
      const req = slot.min >= 1 ? 'choose ' + (slot.multi ? 'at least one' : 'one') : 'optional';
      sec.append(h('h3', {}, slot.label, h('span', { class: 'muted small', text: ' · ' + req })));
      if (slot.live && !slot.items.length) sec.append(h('p', { class: 'muted', text: "Today's menu for this spot isn't available yet. Use Search to log the pieces." }));
      let groups = [{ name: null, items: slot.items }];
      if (slot.live) {
        const by = new Map();
        for (const it of slot.items) { if (!by.has(it.station)) by.set(it.station, []); by.get(it.station).push(it); }
        groups = [...by].map(([name, items]) => ({ name, items }));
      }
      for (const g of groups) {
        if (g.name) sec.append(h('h4', { class: 'station-h', text: g.name }));
        const ul = h('ul', { class: 'rows pick' });
        for (const raw of g.items) {
          const it = withManual(raw);
          const q = picks[si].get(it.id) || 0;
          const on = q > 0;
          const sub = h('span', { class: 'row-sub' }, it.serving ? `${it.serving} · ` : '', it.missing ? h('span', { class: 'warn-text', text: 'tap to add nutrition' }) : macroLine(it.n));
          if (slot.multi) {
            ul.append(h('li', { class: on ? 'on' : '' },
              h('div', { class: 'row-btn static' },
                h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: it.name }), sub),
                on ? stepper(q, v => { if (v === 0) picks[si].delete(it.id); else picks[si].set(it.id, v); if (v === 0) draw(); else renderTotal(); }, { min: 0 })
                   : h('button', { class: 'btn small', 'aria-label': 'Add ' + it.name, onclick: () => {
                       if (it.missing) { manualForm(raw, draw, loc.link); return; }
                       if (picks[si].size >= slot.max) { toast(`Up to ${slot.max} for ${slot.label}`); return; }
                       picks[si].set(it.id, 1); draw(); } }, '+ Add'))));
          } else {
            ul.append(h('li', { class: on ? 'on' : '' },
              h('button', { class: 'row-btn', role: 'radio', 'aria-checked': String(on), onclick: () => {
                if (it.missing) { manualForm(raw, () => { picks[si].clear(); picks[si].set(it.id, 1); draw(); }, loc.link); return; }
                if (on && slot.min === 0) picks[si].clear(); else { picks[si].clear(); picks[si].set(it.id, 1); }
                draw(); } },
                h('span', { class: 'radio', 'aria-hidden': 'true' }),
                h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: it.name }), sub),
                it.manual ? h('span', { class: 'tag', text: 'your numbers', onclick: e => { e.stopPropagation(); manualForm(raw, draw, loc.link); } }) : null)));
          }
        }
        sec.append(ul);
      }
      body.append(sec);
    });
    renderTotal();
  };
  draw();

  const comboFood = () => {
    const { n, parts } = computeTotal();
    const desc = parts.map(p => (p.qty !== 1 ? fmtQty(p.qty) + '× ' : '') + p.name).join(', ');
    // non-exchange menus (Bento): name the entry after what you picked, not the menu section
    return { id: `${loc.id}:${option.name}`, name: loc.notExchange && desc ? desc.replace(/, /g, ' + ') : option.name, place: loc.notExchange ? loc.name : `${loc.name} (exchange)`, source: 'exchange', serving: loc.notExchange ? option.name : desc, n, parts };
  };
  const validate = () => {
    const missing = slots.findIndex((s, i) => s.min >= 1 && picks[i].size === 0);
    if (missing >= 0) { toast(`Pick a ${slots[missing].label.toLowerCase()}`); return false; }
    const { n, parts, incomplete } = computeTotal();
    if (incomplete) { toast('Add nutrition for the flagged item first'); return false; }
    if (!parts.length && !n.kcal) { toast('Pick what you ate'); return false; }
    return true;
  };
  const star = h('button', { class: 'btn icon star-btn', 'aria-label': 'Save this combo to favorites', title: 'Save to favorites', onclick: () => {
    if (!validate()) return;
    const f = findFavorite(comboFood());
    if (f) { toast('Already in favorites'); return; }
    addFavorite(comboFood()); star.textContent = '★'; star.classList.add('on');
    toast('Saved to favorite meals');
  } }, '☆');
  const sheet = openSheet(`${loc.name}: ${option.name}`, body, {
    footer: h('div', { class: 'foot-row' }, totalBox, star,
      h('button', { class: 'btn primary', onclick: () => {
        if (!validate()) return;
        const food = comboFood();
        addEntry(todayISO(), food, 1);
        toast(`Added ${option.name}`);
        sheet.close();
      } }, 'Add')),
  });
}

async function liveItemsFor(locKey) {
  try {
    const data = await loadMenus();
    const loc = data.locations?.[locKey];
    if (!loc) return [];
    const seen = new Set(); const out = [];
    for (const p of loc.periods) for (const st of p.stations) for (const it of st.items) {
      if (seen.has(it.name)) continue; seen.add(it.name);
      out.push({ ...it, id: it.id, station: st.name });
    }
    return out;
  } catch { return []; }
}

export async function renderExchange(root) {
  clear(root);
  let ex;
  try { ex = await loadExchanges(); } catch {
    root.append(emptyState("Couldn't load the meal exchange list.")); return;
  }
  const draw = () => {
    clear(root);
    if (!ui.loc) {
      root.append(favoritesSection('exchange', { title: 'Favorite meals', emptyText: 'Build a combo and tap ☆ to save it here, e.g. your usual nugget meal.' }));
      root.append(h('div', { class: 'section-head' }, h('h3', { text: 'All spots' })));
      root.append(h('p', { class: 'muted small pad-x', text: `Meal exchanges · ${ex.updated}` }));
      const ul = h('ul', { class: 'cards' });
      for (const loc of ex.locations) {
        ul.append(h('li', {}, h('button', { class: 'card-btn', onclick: () => { ui.loc = loc.id; draw(); } },
          h('span', { class: 'card-title', text: loc.name }),
          h('span', { class: 'muted small', text: `${loc.notExchange ? 'Full menu · not a meal exchange' : loc.options.length + ' exchange options'}${loc.where ? ' · ' + loc.where : ''}` }))));
      }
      root.append(ul);
      root.append(h('p', { class: 'muted small pad', text: ex.sourceNote }));
      return;
    }
    const loc = ex.locations.find(l => l.id === ui.loc);
    root.append(h('div', { class: 'toolbar' },
      h('button', { class: 'btn ghost', onclick: () => { ui.loc = null; draw(); } }, '‹ All spots'),
      h('h2', { class: 'toolbar-title', text: loc.name })));
    if (loc.note) root.append(h('p', { class: 'muted small pad-x' }, loc.note, loc.link ? [' ', h('a', { href: loc.link, target: '_blank', rel: 'noopener', text: 'Nutrition guide ↗' })] : null));
    const ul = h('ul', { class: 'rows' });
    for (const opt of loc.options) {
      ul.append(h('li', {}, h('button', { class: 'row-btn', onclick: async () => {
        const live = opt.live ? await liveItemsFor(loc.liveMenu) : null;
        builderSheet(loc, opt, ex, live);
      } },
        h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: opt.name }),
          h('span', { class: 'row-sub', text: opt.live ? "Build from today's menu" : opt.slots.map(s => s.label).join(' + ') })),
        h('span', { class: 'row-add', 'aria-hidden': 'true', text: '›' }))));
    }
    root.append(ul);
  };
  draw();
}
