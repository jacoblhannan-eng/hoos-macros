// Tiny DOM helpers + shared widgets (sheet, toast, portion stepper, nutrition table).
import { NUTRIENTS, fmt, unit, scale } from './nutrients.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }
// clear + append, skipping null/false children
export function put(el, ...kids) { clear(el); for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k); return el; }

// ---- bottom sheet ----
let sheetStack = [];
export function openSheet(title, body, { footer } = {}) {
  const root = document.getElementById('sheet-root');
  const close = () => {
    wrap.classList.remove('open');
    setTimeout(() => wrap.remove(), 200);
    sheetStack = sheetStack.filter(s => s !== wrap);
    if (!sheetStack.length) document.body.classList.remove('sheet-open');
  };
  const wrap = h('div', { class: 'sheet-wrap', onclick: e => { if (e.target === wrap) close(); } },
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'sheet-head' },
        h('h2', { text: title }),
        h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: close, text: '✕' })),
      h('div', { class: 'sheet-body' }, body),
      footer ? h('div', { class: 'sheet-foot' }, footer) : null));
  wrap._close = close;
  root.append(wrap);
  sheetStack.push(wrap);
  document.body.classList.add('sheet-open');
  requestAnimationFrame(() => wrap.classList.add('open'));
  return { close, el: wrap };
}

export function closeAllSheets() { for (const w of [...sheetStack]) w._close(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetStack.length) sheetStack[sheetStack.length - 1]._close(); });

export function toast(msg) {
  const t = h('div', { class: 'toast', role: 'status', text: msg });
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
}

// ---- portion stepper ----
export const STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4, 5, 6, 8];
export function fmtQty(q) {
  const frac = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
  const whole = Math.floor(q), rest = +(q - whole).toFixed(2);
  if (!rest) return String(whole);
  return (whole ? whole : '') + (frac[rest] || rest.toString().slice(1));
}
export function stepper(value, onChange, { min = 0.25 } = {}) {
  let v = value;
  const label = h('span', { class: 'qty', 'aria-live': 'polite' });
  const render = () => { label.textContent = fmtQty(v) + '×'; };
  const move = dir => {
    const steps = min === 0 ? [0, ...STEPS] : STEPS;
    const next = dir > 0 ? steps.find(s => s > v + 1e-9) : [...steps].reverse().find(s => s < v - 1e-9);
    if (next == null) return;
    v = next; render(); onChange(v);
  };
  render();
  return h('div', { class: 'stepper' },
    h('button', { class: 'step-btn', 'aria-label': 'Less', onclick: () => move(-1), text: '−' }),
    label,
    h('button', { class: 'step-btn', 'aria-label': 'More', onclick: () => move(1), text: '+' }));
}

// ---- compact macro line: "420 kcal · 29 g protein · 3 g fiber" ----
export function macroLine(n, q = 1) {
  const s = scale(n || {}, q);
  const bits = [];
  bits.push(h('b', { text: n?.kcal != null ? fmt(s.kcal, 'kcal') : '?' }), ' kcal');
  if (n?.protein != null) bits.push(' · ', h('b', { text: fmt(s.protein, 'protein') }), ' g P');
  if (n?.fiber != null) bits.push(' · ', h('b', { text: fmt(s.fiber, 'fiber') }), ' g fiber');
  return h('span', { class: 'macro-line' }, bits);
}

export function nutritionTable(n, q = 1) {
  const s = scale(n || {}, q);
  const rows = NUTRIENTS.filter(x => s[x.key] != null).map(x =>
    h('tr', {}, h('th', { scope: 'row', text: x.label }), h('td', { text: `${fmt(s[x.key], x.key)} ${unit(x.key)}` })));
  if (!rows.length) return h('p', { class: 'muted', text: 'No nutrition information.' });
  return h('table', { class: 'ntable' }, h('tbody', {}, rows));
}

export function emptyState(text, action) {
  return h('div', { class: 'empty' }, h('p', { text }), action || null);
}

export function segmented(options, value, onChange, label) {
  const wrap = h('div', { class: 'seg', role: 'tablist', 'aria-label': label || '' });
  for (const o of options) {
    wrap.append(h('button', {
      role: 'tab', 'aria-selected': String(o.value === value), class: o.value === value ? 'on' : '',
      onclick: () => onChange(o.value),
    }, o.label));
  }
  return wrap;
}

// ---- drag to reorder (touch + mouse + keyboard) ----
// Each <li> holds a `.drag-handle` button. Drag it, or focus it and press ↑/↓.
export function dragHandle(label) {
  return h('button', { class: 'drag-handle', type: 'button', 'aria-label': `Reorder ${label}: drag, or use arrow keys`, title: 'Drag to reorder' },
    h('span', { 'aria-hidden': 'true', text: '≡' }));
}
export function makeSortable(list, onMove) {
  list.addEventListener('keydown', e => {
    const hd = e.target.closest('.drag-handle'); if (!hd) return;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const items = [...list.children], from = items.indexOf(hd.closest('li'));
    const to = from + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= items.length) return;
    onMove(from, to, { focus: to });
  });
  list.addEventListener('pointerdown', e => {
    const hd = e.target.closest('.drag-handle');
    if (!hd || !list.contains(hd) || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const li = hd.closest('li');
    const from = [...list.children].indexOf(li);
    const startY = e.pageY, startTop = li.offsetTop;
    hd.setPointerCapture(e.pointerId);
    li.classList.add('dragging');
    list.classList.add('sorting');
    const move = ev => {
      const y = ev.pageY;
      const mid = el => el.offsetTop + el.offsetHeight / 2;
      const myCenter = startTop + (y - startY) + li.offsetHeight / 2;
      while (li.nextElementSibling && myCenter > mid(li.nextElementSibling)) list.insertBefore(li.nextElementSibling, li);
      // move the neighbours, never the dragged <li>: re-inserting it would drop the pointer capture
      while (li.previousElementSibling && myCenter < mid(li.previousElementSibling)) list.insertBefore(li.previousElementSibling, li.nextElementSibling);
      li.style.transform = `translateY(${y - startY - (li.offsetTop - startTop)}px)`;
      // keep the page scrolling when dragging near the top/bottom edge
      if (ev.clientY < 90 && y < startY) window.scrollBy(0, -10);
      else if (ev.clientY > window.innerHeight - 110 && y > startY) window.scrollBy(0, 10);
    };
    const end = () => {
      hd.removeEventListener('pointermove', move);
      hd.removeEventListener('pointerup', end);
      hd.removeEventListener('pointercancel', end);
      li.classList.remove('dragging'); list.classList.remove('sorting');
      li.style.transform = '';
      const to = [...list.children].indexOf(li);
      if (to !== from) onMove(from, to, {});
    };
    hd.addEventListener('pointermove', move);
    hd.addEventListener('pointerup', end);
    hd.addEventListener('pointercancel', end);
  });
  return list;
}
