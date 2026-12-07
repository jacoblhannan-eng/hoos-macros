// Favorites: one-tap logging for snacks and saved meal-exchange combos.
import { h, put, openSheet, stepper, macroLine, nutritionTable, toast, fmtQty } from '../ui.js';
import { getState, addEntry, todayISO, findFavorite, addFavorite, removeFavorite, updateFavorite, moveFavorite } from '../store.js';
import { NUTRIENTS, scale } from '../nutrients.js';
import { scanBarcode } from '../scanner.js';
import { lookupBarcodeFood } from './search.js';

const logFavorite = (f, qty = f.qty || 1) => {
  addEntry(todayISO(), { id: f.refId || f.fid, name: f.name, place: f.place, source: f.source, serving: f.serving, n: f.n, parts: f.parts }, qty);
  toast(`Added ${f.name}`);
};

// ☆ / ★ toggle for any food-like object. onChange lets the caller redraw.
export function starButton(foodOrGetter, { qty = 1, onChange } = {}) {
  const get = () => (typeof foodOrGetter === 'function' ? foodOrGetter() : foodOrGetter);
  const btn = h('button', { class: 'btn star-btn', type: 'button' });
  const render = () => {
    const on = !!findFavorite(get());
    btn.textContent = on ? '★ Favorite' : '☆ Favorite';
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  };
  btn.addEventListener('click', () => {
    const food = get();
    const f = findFavorite(food);
    if (f) { removeFavorite(f.fid); toast('Removed from favorites'); }
    else { addFavorite(food, typeof qty === 'function' ? qty() : qty); toast('Saved to favorites'); }
    render(); onChange?.();
  });
  btn.refresh = render;
  render();
  return btn;
}

function nutritionForm(fav, onSaved) {
  const keys = ['kcal', 'protein', 'fiber', 'carbs', 'fat', 'sugar', 'sodium', 'satFat'];
  const inputs = {};
  const serving = h('input', { class: 'input', value: fav.serving || '1 serving' });
  const body = h('div', {},
    h('p', { class: 'muted small', text: 'Copy these from the package’s Nutrition Facts label (per serving).' }),
    h('label', { class: 'field' }, h('span', { class: 'label', text: 'Serving' }), serving),
    h('div', { class: 'grid2' }, keys.map(k => {
      const def = NUTRIENTS.find(x => x.key === k);
      inputs[k] = h('input', { class: 'input', type: 'number', inputMode: 'decimal', step: 'any', min: 0, value: fav.n?.[k] ?? '' });
      return h('label', { class: 'field' }, h('span', { class: 'label', text: `${def.label} (${def.unit})` }), inputs[k]);
    })));
  const sheet = openSheet(fav.name, body, {
    footer: h('button', { class: 'btn primary block', onclick: () => {
      const n = {};
      for (const k of keys) { const v = parseFloat(inputs[k].value); if (Number.isFinite(v)) n[k] = v; }
      if (n.kcal == null) { toast('Calories are required'); return; }
      updateFavorite(fav.fid, { n, serving: serving.value.trim(), missing: false, source: 'custom' });
      sheet.close(); toast('Saved'); onSaved?.();
    } }, 'Save'),
  });
}

function fillFromBarcode(fav, onSaved) {
  scanBarcode(async code => {
    toast('Looking up ' + code + '…');
    const food = await lookupBarcodeFood(code);
    if (!food) { toast('Not found: enter the label numbers instead'); nutritionForm(fav, onSaved); return; }
    const grams = food.servingGrams || 100;
    updateFavorite(fav.fid, {
      name: food.name || fav.name, place: food.brand || fav.place, source: food.source, missing: false,
      serving: food.servingGrams ? (food.servingLabel || `${grams} g`) : '100 g',
      n: scale(food.per100, grams / 100),
    });
    toast('Saved ' + (food.name || fav.name));
    onSaved?.();
  });
}

export function favoriteSheet(fav, onChange) {
  if (fav.missing) {
    openSheet(fav.name, h('div', {},
      h('p', { text: 'This favorite needs its nutrition once. Scan the barcode on the box (or the stick wrapper), or type in the label.' }),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn primary', onclick: e => { e.target.closest('.sheet-wrap')._close(); fillFromBarcode(fav, onChange); } }, 'Scan barcode'),
        h('button', { class: 'btn', onclick: e => { e.target.closest('.sheet-wrap')._close(); nutritionForm(fav, onChange); } }, 'Enter label'),
        h('button', { class: 'btn danger', onclick: e => { removeFavorite(fav.fid); e.target.closest('.sheet-wrap')._close(); onChange?.(); } }, 'Remove'))));
    return;
  }
  let qty = fav.qty || 1;
  const live = h('div');
  const render = () => put(live, h('p', { class: 'big-macros' }, macroLine(fav.n, qty)), nutritionTable(fav.n, qty));
  render();
  const sheet = openSheet(fav.name, h('div', {},
    h('p', { class: 'muted', text: [fav.place, fav.serving].filter(Boolean).join(' · ') }),
    h('div', { class: 'field row' }, h('span', { class: 'label', text: 'How much' }), stepper(qty, v => { qty = v; render(); })),
    live,
    h('div', { class: 'row gap wrap fav-tools' },
      h('button', { class: 'btn small', onclick: () => { updateFavorite(fav.fid, { qty }); toast(`Default set to ${fmtQty(qty)}×`); onChange?.(); } }, 'Make this the default amount'),
      fav.kind === 'snack' ? h('button', { class: 'btn small', onclick: () => { sheet.close(); nutritionForm(fav, onChange); } }, 'Edit nutrition') : null,
      h('button', { class: 'btn small', 'aria-label': 'Move up', onclick: () => { moveFavorite(fav.fid, -1); onChange?.(); } }, '↑'),
      h('button', { class: 'btn small', 'aria-label': 'Move down', onclick: () => { moveFavorite(fav.fid, 1); onChange?.(); } }, '↓'),
      h('button', { class: 'btn small danger', onclick: () => { removeFavorite(fav.fid); sheet.close(); toast('Removed from favorites'); onChange?.(); } }, 'Remove'))), {
    footer: h('button', { class: 'btn primary block', onclick: () => { logFavorite(fav, qty); sheet.close(); } }, 'Add to today'),
  });
}

// List section used on the Search tab (snacks) and the Exchange tab (meals).
export function favoritesSection(kind, { title, emptyText, onChange } = {}) {
  const wrap = h('div', { class: 'favs' });
  const draw = () => {
    const favs = getState().favorites.filter(f => f.kind === kind);
    put(wrap,
      h('div', { class: 'section-head' }, h('h3', {}, h('span', { class: 'star', 'aria-hidden': 'true', text: '★ ' }), title)),
      favs.length ? h('ul', { class: 'rows' }, favs.map(f => h('li', {},
        h('div', { class: 'row-btn fav-row' },
          h('button', { class: 'row-main plain', onclick: () => favoriteSheet(f, () => { draw(); onChange?.(); }) },
            h('span', { class: 'row-title', text: f.name }),
            h('span', { class: 'row-sub' }, f.missing ? h('span', { class: 'warn-text', text: 'tap to add nutrition' })
              : [((f.qty || 1) !== 1 ? `${fmtQty(f.qty)}× ` : '') + (f.serving || ''), f.serving ? ' · ' : '', macroLine(f.n, f.qty || 1)])),
          f.missing ? null : h('button', { class: 'quick-add', 'aria-label': `Log ${f.name}`, onclick: () => logFavorite(f) }, '+')))))
        : h('p', { class: 'muted small pad-x', text: emptyText }));
  };
  draw();
  return wrap;
}
