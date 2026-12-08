// Search foods outside the dining halls: USDA FoodData Central + Open Food Facts,
// barcode lookup, recents and custom foods.
import { h, clear, put, openSheet, stepper, macroLine, nutritionTable, toast, emptyState, segmented } from '../ui.js';
import { addEntry, todayISO, getState, update } from '../store.js';
import { NUTRIENTS, scale } from '../nutrients.js';
import { scanBarcode } from '../scanner.js';
import { favoritesSection, starButton } from './favorites.js';
import { searchCommon } from '../commonFoods.js';

// ---------- USDA ----------
const USDA_IDS = {
  1008: 'kcal', 2047: 'kcal', 2048: 'kcal', 1003: 'protein', 1005: 'carbs', 1004: 'fat', 1079: 'fiber',
  2000: 'sugar', 1063: 'sugar', 1235: 'addedSugar', 1093: 'sodium', 1258: 'satFat', 1257: 'transFat', 1253: 'chol',
  1092: 'potassium', 1087: 'calcium', 1089: 'iron', 1090: 'magnesium', 1095: 'zinc', 1106: 'vitA', 1162: 'vitC',
  1114: 'vitD', 1178: 'b12', 1190: 'folate', 1177: 'folate',
};
const usdaKey = () => getState().settings.usdaKey?.trim() || 'DEMO_KEY';

function usdaNutrients(list) {
  const n = {};
  for (const fn of list || []) {
    const id = fn.nutrientId ?? fn.nutrient?.id;
    const key = USDA_IDS[id];
    const val = fn.value ?? fn.amount;
    if (!key || typeof val !== 'number') continue;
    if (key === 'kcal' && n.kcal != null && id !== 1008) continue; // prefer 1008
    if (key === 'folate' && n.folate != null && id === 1177) continue; // prefer DFE
    n[key] = val;
  }
  if (n.kcal == null) {
    const kj = (list || []).find(f => (f.nutrientId ?? f.nutrient?.id) === 1062);
    if (kj) n.kcal = (kj.value ?? kj.amount) / 4.184;
  }
  return n; // per 100 g (or 100 ml)
}

async function usdaSearch(q) {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(usdaKey())}&query=${encodeURIComponent(q)}&pageSize=25&dataType=${encodeURIComponent('Foundation,SR Legacy,Survey (FNDDS),Branded')}`;
  const res = await fetch(url);
  if (res.status === 429) throw new Error(usdaKey() === 'DEMO_KEY' ? 'USDA search is out of free searches for this hour (the shared demo key allows only a few). Add your own free key in Settings to fix this for good.' : 'USDA rate limit hit for your key; try again in a bit.');
  if (!res.ok) throw new Error('USDA search failed');
  const data = await res.json();
  return (data.foods || []).map(f => ({
    id: 'usda:' + f.fdcId, fdcId: f.fdcId, source: 'usda',
    name: titleCase(f.description), brand: f.brandOwner || f.brandName || '',
    kind: f.dataType, per100: usdaNutrients(f.foodNutrients),
    servingSize: f.servingSize, servingUnit: f.servingSizeUnit, householdServing: f.householdServingFullText,
  })).filter(f => f.per100.kcal != null)
    // plain foods (USDA's generic entries) before brands; then names that start with the search
    .map((f, i) => ({ f, i, g: f.kind === 'Branded' ? 1 : 0, st: f.name.toLowerCase().startsWith(q.toLowerCase().split(/\s+/)[0]) ? 0 : 1 }))
    .sort((a, b) => a.g - b.g || a.st - b.st || a.i - b.i).map(x => x.f);
}
async function usdaPortions(food) {
  try {
    const res = await fetch(`https://api.nal.usda.gov/fdc/v1/food/${food.fdcId}?api_key=${encodeURIComponent(usdaKey())}`);
    if (!res.ok) return;
    const d = await res.json();
    const full = usdaNutrients(d.foodNutrients);
    if (Object.keys(full).length > Object.keys(food.per100).length) food.per100 = full;
    food.portions = (d.foodPortions || []).filter(p => p.gramWeight).map(p => ({
      label: [p.amount && p.amount !== 1 ? p.amount : '', p.modifier && !/^\d+$/.test(p.modifier) ? p.modifier : (p.measureUnit?.name !== 'undetermined' ? p.measureUnit?.name : ''), p.portionDescription && p.portionDescription !== 'Quantity not specified' ? p.portionDescription : ''].filter(Boolean).join(' ').trim() || `${p.gramWeight} g`,
      grams: p.gramWeight,
    }));
  } catch { /* offline or rate limited – fall back to grams */ }
}

// ---------- Open Food Facts ----------
const OFF_FIELDS = 'code,product_name,brands,serving_size,serving_quantity,nutriments,quantity';
function offNutrients(m) {
  if (!m) return {};
  const g = k => (typeof m[k] === 'number' ? m[k] : (m[k] != null && m[k] !== '' ? parseFloat(m[k]) : undefined));
  const n = {
    kcal: g('energy-kcal_100g') ?? (g('energy_100g') != null ? g('energy_100g') / 4.184 : undefined),
    protein: g('proteins_100g'), carbs: g('carbohydrates_100g'), fat: g('fat_100g'), fiber: g('fiber_100g'),
    sugar: g('sugars_100g'), addedSugar: g('added-sugars_100g'), satFat: g('saturated-fat_100g'), transFat: g('trans-fat_100g'),
  };
  const mg = (k, f = 1000) => (g(k) != null ? g(k) * f : undefined);
  Object.assign(n, {
    sodium: mg('sodium_100g'), chol: mg('cholesterol_100g'), potassium: mg('potassium_100g'), calcium: mg('calcium_100g'),
    iron: mg('iron_100g'), magnesium: mg('magnesium_100g'), zinc: mg('zinc_100g'), vitC: mg('vitamin-c_100g'),
    vitA: mg('vitamin-a_100g', 1e6), vitD: mg('vitamin-d_100g', 1e6), b12: mg('vitamin-b12_100g', 1e6),
  });
  for (const k of Object.keys(n)) if (n[k] == null || Number.isNaN(n[k])) delete n[k];
  return n;
}
function offProduct(p) {
  return {
    id: 'off:' + p.code, code: p.code, source: 'off',
    name: p.product_name || 'Unnamed product', brand: (p.brands || '').split(',')[0],
    kind: 'Open Food Facts', per100: offNutrients(p.nutriments),
    servingGrams: p.serving_quantity ? parseFloat(p.serving_quantity) : null, servingLabel: p.serving_size || '',
  };
}
async function offSearch(q) {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=25&fields=${OFF_FIELDS}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Open Food Facts search failed');
  const data = await res.json();
  return (data.products || []).map(offProduct).filter(f => f.per100.kcal != null && f.name);
}
async function offBarcode(code) {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;
  return offProduct(data.product);
}
export async function lookupBarcodeFood(code) {
  return (await offBarcode(code).catch(() => null)) || (await usdaBarcode(code));
}
async function usdaBarcode(code) {
  try {
    const list = await usdaSearch(code.replace(/^0+/, ''));
    return list.find(f => f.kind === 'Branded') || null;
  } catch { return null; }
}

const titleCase = s => (s || '').toLowerCase().replace(/(^|[\s,(/-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

// ---------- detail / add sheet ----------
async function foodSheet(food) {
  if (food.source === 'usda' && !food.portions) await usdaPortions(food);
  const units = [];
  if (food.source === 'common') {
    for (const p of food.portions) units.push({ label: `${p.label} (${Math.round(p.grams)} g)`, grams: p.grams });
  } else if (food.source === 'usda') {
    if (food.servingSize && /^(g|ml|grm|mlt)$/i.test(food.servingUnit || '')) units.push({ label: food.householdServing ? `1 serving (${food.householdServing}, ${food.servingSize} ${food.servingUnit.toLowerCase().replace('grm', 'g').replace('mlt', 'ml')})` : `1 serving (${food.servingSize} ${food.servingUnit.toLowerCase()})`, grams: food.servingSize });
    for (const p of food.portions || []) units.push({ label: `${p.label} (${Math.round(p.grams)} g)`, grams: p.grams });
  } else if (food.source === 'off' && food.servingGrams) {
    units.push({ label: `1 serving (${food.servingLabel || food.servingGrams + ' g'})`, grams: food.servingGrams });
  }
  units.push({ label: '100 g', grams: 100 }, { label: '1 g', grams: 1, custom: true });
  let unitIdx = 0, qty = 1;
  const gramsInput = h('input', { class: 'input', type: 'number', inputMode: 'decimal', min: 1, value: 100, 'aria-label': 'Grams' });
  const live = h('div');
  const per = () => units[unitIdx].custom ? (parseFloat(gramsInput.value) || 0) : units[unitIdx].grams;
  const n = () => scale(food.per100, per() / 100);
  const qtyWrap = h('div', { class: 'field row' });
  const render = () => {
    put(qtyWrap, units[unitIdx].custom
      ? h('label', { class: 'row gap grow' }, h('span', { class: 'label', text: 'Grams' }), gramsInput)
      : h('span', { class: 'label', text: 'How many' }), units[unitIdx].custom ? null : stepper(qty, v => { qty = v; renderNumbers(); }));
    renderNumbers();
  };
  const renderNumbers = () => put(live, h('p', { class: 'big-macros' }, macroLine(n(), units[unitIdx].custom ? 1 : qty)), nutritionTable(n(), units[unitIdx].custom ? 1 : qty));
  gramsInput.addEventListener('input', renderNumbers);
  const select = h('select', { class: 'input', onchange: e => { unitIdx = +e.target.value; qty = 1; render(); } },
    units.map((u, i) => h('option', { value: i, text: u.label })));
  const body = h('div', {},
    food.brand ? h('p', { class: 'muted', text: food.brand }) : null,
    h('label', { class: 'field' }, h('span', { class: 'label', text: 'Serving' }), select),
    qtyWrap, live,
    h('p', { class: 'muted small', text: food.source === 'common' ? 'USDA FoodData Central (built into the app, works offline)' : food.source === 'usda' ? `USDA FoodData Central · ${food.kind}` : 'Open Food Facts (crowd-sourced label data)' }));
  render();
  const current = () => {
    const custom = units[unitIdx].custom;
    return { id: food.id, name: food.name, place: food.brand || '', source: food.source, serving: custom ? `${per()} g` : units[unitIdx].label, n: n() };
  };
  const star = starButton(current, { qty: () => (units[unitIdx].custom ? 1 : qty) });
  select.addEventListener('change', () => star.refresh());
  const sheet = openSheet(food.name, body, {
    footer: h('div', { class: 'foot-row' }, star,
      h('button', { class: 'btn primary grow', onclick: () => {
        addEntry(todayISO(), current(), units[unitIdx].custom ? 1 : qty);
        toast(`Added ${food.name}`); sheet.close();
      } }, 'Add to today')),
  });
}

function savedFoodSheet(food) {
  let qty = food.qty || 1;
  const live = h('div');
  const render = () => put(live, h('p', { class: 'big-macros' }, macroLine(food.n, qty)), nutritionTable(food.n, qty));
  render();
  const sheet = openSheet(food.name, h('div', {},
    h('p', { class: 'muted', text: [food.place, food.serving].filter(Boolean).join(' · ') }),
    h('div', { class: 'field row' }, h('span', { class: 'label', text: 'How much' }), stepper(qty, v => { qty = v; render(); })), live), {
    footer: h('div', { class: 'foot-row' }, starButton(food, { qty: () => qty }),
      h('button', { class: 'btn primary grow', onclick: () => { addEntry(todayISO(), food, qty); toast(`Added ${food.name}`); sheet.close(); } }, 'Add to today')),
  });
}

export function customFoodSheet(existing) {
  const keys = ['kcal', 'protein', 'fiber', 'carbs', 'fat', 'sugar', 'addedSugar', 'sodium', 'satFat', 'chol', 'potassium', 'calcium', 'iron', 'vitC', 'vitD'];
  const name = h('input', { class: 'input', required: true, value: existing?.name || '', placeholder: 'e.g. Mom\'s protein bars' });
  const serving = h('input', { class: 'input', value: existing?.serving || '1 serving' });
  const inputs = {};
  const body = h('div', {},
    h('label', { class: 'field' }, h('span', { class: 'label', text: 'Name' }), name),
    h('label', { class: 'field' }, h('span', { class: 'label', text: 'Serving' }), serving),
    h('p', { class: 'muted small', text: 'Per serving. Calories required; leave anything else blank if unknown.' }),
    h('div', { class: 'grid2' }, keys.map(k => {
      const def = NUTRIENTS.find(x => x.key === k);
      inputs[k] = h('input', { class: 'input', type: 'number', inputMode: 'decimal', step: 'any', min: 0, value: existing?.n?.[k] ?? '' });
      return h('label', { class: 'field' }, h('span', { class: 'label', text: `${def.label} (${def.unit})` }), inputs[k]);
    })));
  const sheet = openSheet(existing ? 'Edit custom food' : 'New custom food', body, {
    footer: h('div', { class: 'foot-row' },
      existing ? h('button', { class: 'btn danger', onclick: () => { update(s => { s.customFoods = s.customFoods.filter(f => f.id !== existing.id); }); sheet.close(); toast('Deleted'); } }, 'Delete') : null,
      h('button', { class: 'btn primary grow', onclick: () => {
        const n = {};
        for (const k of keys) { const v = parseFloat(inputs[k].value); if (Number.isFinite(v)) n[k] = v; }
        if (!name.value.trim() || n.kcal == null) { toast('Name and calories are required'); return; }
        const food = { id: existing?.id || 'custom:' + Date.now().toString(36), name: name.value.trim(), serving: serving.value.trim(), source: 'custom', n };
        update(s => { s.customFoods = [food, ...s.customFoods.filter(f => f.id !== food.id)]; });
        sheet.close(); toast('Saved');
      } }, 'Save')),
  });
}

// ---------- view ----------
const ui = { q: '', source: 'usda', results: null, common: [], error: '', loading: false, seq: 0 };

export function renderSearch(root) {
  clear(root);
  const input = h('input', { type: 'search', class: 'input', placeholder: 'Search foods, brands, restaurants…', value: ui.q, enterKeyHint: 'search', 'aria-label': 'Search foods' });
  const form = h('form', { class: 'search-bar', onsubmit: e => { e.preventDefault(); input.blur(); run(); } },
    input,
    h('button', { type: 'button', class: 'btn icon', 'aria-label': 'Scan barcode', onclick: () => scanBarcode(lookupBarcode) }, scanIcon()));
  const resultsEl = h('div');
  root.append(form,
    h('div', { class: 'pad-x' }, segmented([{ value: 'usda', label: 'USDA' }, { value: 'off', label: 'Packaged (OFF)' }], ui.source, v => { ui.source = v; renderSearch(root); if (ui.q) run(); }, 'Database')),
    resultsEl);

  async function run() {
    ui.q = input.value.trim();
    if (!ui.q) { ui.results = null; ui.common = []; draw(); return; }
    ui.common = searchCommon(ui.q);
    const my = ++ui.seq;
    ui.loading = true; ui.error = ''; draw();
    try {
      let r = ui.source === 'usda' ? await usdaSearch(ui.q) : await offSearch(ui.q);
      if (my !== ui.seq) return;
      ui.results = r;
    } catch (e) {
      if (my !== ui.seq) return;
      ui.error = e.message; ui.results = [];
      if (ui.source === 'usda') { // fall back to OFF so search still works
        try { ui.results = await offSearch(ui.q); ui.error += ' Showing Open Food Facts results instead.'; } catch { /* both down */ }
      }
    }
    ui.loading = false; draw();
  }

  async function lookupBarcode(code) {
    toast('Looking up ' + code + '…');
    const food = await lookupBarcodeFood(code);
    if (food) foodSheet(food);
    else openSheet('Not found', h('div', {}, h('p', { text: `No product found for barcode ${code}.` }),
      h('button', { class: 'btn primary', onclick: () => customFoodSheet() }, 'Create a custom food')));
  }

  function resultRow(f) {
    return h('li', {}, h('button', { class: 'row-btn', onclick: () => foodSheet(f) },
      h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: f.name }),
        h('span', { class: 'row-sub' }, f.brand ? f.brand + ' · ' : '', 'per 100 g: ', macroLine(f.per100))),
      h('span', { class: 'row-add', 'aria-hidden': 'true', text: '+' })));
  }

  function draw() {
    clear(resultsEl);
    if (ui.q && (ui.results || ui.loading) && ui.common.length) {
      resultsEl.append(h('div', { class: 'section-head' }, h('h3', { text: 'Common foods' })));
      resultsEl.append(h('ul', { class: 'rows' }, ui.common.map(resultRow)));
    }
    if (ui.loading) { resultsEl.append(h('p', { class: 'muted pad', text: ui.common.length ? `Searching ${ui.source === 'usda' ? 'USDA' : 'Open Food Facts'} for more…` : 'Searching…' })); return; }
    if (ui.results) {
      if (ui.common.length && (ui.results.length || ui.error)) resultsEl.append(h('div', { class: 'section-head' }, h('h3', { text: ui.source === 'usda' ? 'USDA database' : 'Packaged foods' })));
      if (ui.error) resultsEl.append(h('div', { class: 'banner warn' }, h('span', { 'aria-hidden': 'true', text: '⚠ ' }), ui.error));
      if (!ui.results.length && !ui.common.length) resultsEl.append(emptyState('No results. Try fewer words, or the other database.'));
      else if (ui.results.length) resultsEl.append(h('ul', { class: 'rows' }, ui.results.map(resultRow)));
      return;
    }
    // idle: custom foods + recents
    const st = getState();
    resultsEl.append(favoritesSection('snack', { title: 'Favorite snacks', emptyText: 'Tap ☆ Favorite on any food to pin it here for one-tap logging.', onChange: draw }));
    resultsEl.append(h('div', { class: 'section-head' }, h('h3', { text: 'My foods' }), h('button', { class: 'btn small', onclick: () => customFoodSheet(), text: '+ New' })));
    if (st.customFoods.length) resultsEl.append(h('ul', { class: 'rows' }, st.customFoods.map(f => h('li', {},
      h('button', { class: 'row-btn', onclick: () => savedFoodSheet(f) },
        h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: f.name }), h('span', { class: 'row-sub' }, f.serving ? f.serving + ' · ' : '', macroLine(f.n))),
        h('span', { class: 'tag', role: 'button', tabIndex: 0, text: 'Edit', onclick: e => { e.stopPropagation(); customFoodSheet(f); } }))))));
    else resultsEl.append(h('p', { class: 'muted small pad-x', text: 'Save foods you eat often (snacks in your room, protein shakes) for one-tap logging.' }));
    if (st.recents.length) {
      resultsEl.append(h('div', { class: 'section-head' }, h('h3', { text: 'Recent' })));
      resultsEl.append(h('ul', { class: 'rows' }, st.recents.slice(0, 25).map(f => h('li', {},
        h('button', { class: 'row-btn', onclick: () => savedFoodSheet(f) },
          h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: f.name }),
            h('span', { class: 'row-sub' }, [f.place, f.serving].filter(Boolean).join(' · ') + ' · ', macroLine(f.n, f.qty || 1))),
          h('span', { class: 'row-add', 'aria-hidden': 'true', text: '+' }))))));
    }
    if (!getState().settings.usdaKey) resultsEl.append(h('p', { class: 'muted small pad', text: 'Tip: USDA search uses a shared demo key with a low hourly limit. Add your own free key in Settings.' }));
  }
  draw();
}

function scanIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '22'); svg.setAttribute('height', '22'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M16 8v8');
  p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round');
  svg.append(p);
  return svg;
}
