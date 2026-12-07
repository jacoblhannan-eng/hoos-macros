// Daily column chart with a 7-day average line and a target reference line.
// Single y-axis, thin marks, hairline grid, crosshair tooltip on hover/focus.
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
const tickFmt = v => (v >= 10000 ? Math.round(v / 1000) + 'K' : Math.round(v).toLocaleString());

/**
 * days: [{date:'YYYY-MM-DD', value:number|null}] oldest→newest (null = nothing logged)
 * avg: same length array of rolling averages (null where not enough data)
 */
export function dailyChart({ days, avg, target, unitLabel, label, formatValue }) {
  const W = 360, H = 200, padL = 40, padR = 8, padT = 12, padB = 26;
  const iw = W - padL - padR, ih = H - padT - padB;
  const vals = days.map(d => d.value || 0);
  const max = niceMax(Math.max(...vals, ...(avg.filter(v => v != null)), target || 0) * 1.05);
  const y = v => padT + ih - (v / max) * ih;
  const band = iw / days.length;
  const barW = Math.max(2, Math.min(24, band - 2)); // 2px surface gap between neighbours
  const x = i => padL + i * band + band / 2;

  const wrap = document.createElement('div');
  wrap.className = 'chart';
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: daily values${target ? ' against target ' + formatValue(target) : ''}` });
  // grid + y ticks
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = y(v);
    svg.append(s('line', { x1: padL, x2: W - padR, y1: yy, y2: yy, class: i === 0 ? 'axis' : 'grid' }));
    const t = s('text', { x: padL - 6, y: yy + 3.5, class: 'tick', 'text-anchor': 'end' }); t.textContent = tickFmt(v); svg.append(t);
  }
  // columns: 4px rounded data-end, square at baseline
  days.forEach((d, i) => {
    if (!d.value) return;
    const top = y(d.value), h = padT + ih - top, x0 = x(i) - barW / 2, r = Math.min(4, barW / 2, h);
    svg.append(s('path', { class: 'bar', d: `M${x0},${padT + ih} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + barW - r} Q${x0 + barW},${top} ${x0 + barW},${top + r} V${padT + ih} Z` }));
  });
  // target reference line
  if (target) {
    svg.append(s('line', { x1: padL, x2: W - padR, y1: y(target), y2: y(target), class: 'target' }));
    const tl = s('text', { x: W - padR, y: y(target) - 4, class: 'tick strong', 'text-anchor': 'end' }); tl.textContent = 'Target ' + formatValue(target); svg.append(tl);
  }
  // 7-day average line
  let dpath = '', open = false;
  avg.forEach((v, i) => { if (v == null) { open = false; return; } dpath += (open ? 'L' : 'M') + x(i) + ',' + y(v); open = true; });
  if (dpath) svg.append(s('path', { d: dpath, class: 'avg-line' }));
  const lastI = avg.map((v, i) => (v != null ? i : -1)).filter(i => i >= 0).pop();
  if (lastI != null) svg.append(s('circle', { cx: x(lastI), cy: y(avg[lastI]), r: 4, class: 'avg-dot' }));
  // x labels: first, middle, last
  const lab = i => { const d = new Date(days[i].date + 'T12:00:00'); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
  for (const i of [...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])]) {
    const t = s('text', { x: x(i), y: H - 8, class: 'tick', 'text-anchor': i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle' }); t.textContent = lab(i); svg.append(t);
  }
  // crosshair + hit layer
  const cross = s('line', { y1: padT, y2: padT + ih, class: 'cross', visibility: 'hidden' });
  svg.append(cross);
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
  const show = i => {
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    const d = new Date(days[i].date + 'T12:00:00');
    tip.replaceChildren();
    const head = document.createElement('div'); head.className = 'tip-head'; head.textContent = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const row = (cls, val, name) => { const r = document.createElement('div'); r.className = 'tip-row'; const k = document.createElement('span'); k.className = 'key ' + cls; const b = document.createElement('b'); b.textContent = val; const n = document.createElement('span'); n.textContent = ' ' + name; r.append(k, b, n); return r; };
    tip.append(head, row('k-bar', days[i].value ? formatValue(days[i].value) : '—', 'that day'));
    if (avg[i] != null) tip.append(row('k-avg', formatValue(avg[i]), '7-day avg'));
    tip.hidden = false;
    const px = (x(i) / W) * 100;
    tip.style.left = `clamp(0px, calc(${px}% - 85px), calc(100% - 170px))`;
  };
  const hide = () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  const hit = s('rect', { x: padL, y: padT, width: iw, height: ih, fill: 'transparent', tabindex: 0, 'aria-label': 'Chart: use arrow keys to read days' });
  let focusI = days.length - 1;
  const idxFrom = evt => { const r = svg.getBoundingClientRect(); const vx = ((evt.clientX - r.left) / r.width) * W; return Math.max(0, Math.min(days.length - 1, Math.floor((vx - padL) / band))); };
  hit.addEventListener('pointermove', e => show(idxFrom(e)));
  hit.addEventListener('pointerdown', e => show(idxFrom(e)));
  hit.addEventListener('pointerleave', hide);
  hit.addEventListener('focus', () => show(focusI));
  hit.addEventListener('blur', hide);
  hit.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { focusI = Math.max(0, focusI - 1); show(focusI); } if (e.key === 'ArrowRight') { focusI = Math.min(days.length - 1, focusI + 1); show(focusI); } });
  svg.append(hit);
  wrap.append(svg, tip);
  return wrap;
}
