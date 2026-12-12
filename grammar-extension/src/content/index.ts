/**
 * Content script: finds every editable field, checks each as soon as the page loads (and again after
 * each pause in typing), draws category-colored underlines, and shows a card to accept or dismiss.
 */
import { CATEGORIES, CATEGORY_INFO, type Category, type DocumentStats, type Suggestion } from '../shared/checks/types';
import { dismissalKey, runRules } from '../shared/checks/ruleEngine';
import { DEFAULT_SETTINGS, loadSettings, onSettingsChanged, saveSettings } from '../shared/settings/store';
import { DOMAINS, FORMALITIES, type Settings } from '../shared/settings/schema';
import { siteEnabled } from '../shared/privacy';
import { send } from '../shared/messaging/client';
import { FIELD_SELECTOR, editableAdapter, editableFrom, isShown, textFieldAdapter, type Box, type FieldAdapter } from './fields';
import { contextHTML, esc, previewHTML, rebase, trunc } from './preview';
import { CHECK_SVG, CSS } from './styles';
import { PerfMeter } from './perf';

declare global {
  interface Window { __proofmarkLoaded?: boolean }
}

const MAX_CHARS = 120_000;
const T0_DEBOUNCE_MS = 150;
const RESCAN_MS = 2000;
const IS_EXTENSION_PAGE = location.protocol === 'chrome-extension:';
const HOST = IS_EXTENSION_PAGE ? 'proofmark-editor' : location.hostname;

interface Field {
  adapter: FieldAdapter;
  suggestions: Suggestion[];
  stats: DocumentStats | null;
  /** text the current suggestions were computed for; null = never checked */
  lastText: string | null;
  timer: number;
  /** geometry cache: reused while text, suggestions, position and scroll are unchanged (spec §5.6) */
  geo: { key: string; list: Suggestion[]; rects: Box[][] } | null;
}

interface Rendered { field: Field; sg: Suggestion; rects: Box[] }

function start(): void {
  if (window.__proofmarkLoaded) return;
  window.__proofmarkLoaded = true;
  // canvas-rendered editors: text is not in the DOM (use the Proofmark editor page instead)
  if (/^(docs|sheets|slides)\.google\.com$/.test(location.hostname)) return;

  let settings: Settings = DEFAULT_SETTINGS;
  let dictionary: string[] = [];
  let dismissed = new Set<string>();
  let suppressed = new Set<string>();

  const fields = new Map<HTMLElement, Field>();
  let active: Field | null = null;
  let rendered: Rendered[] = [];
  let hovered: Suggestion | null = null;
  let card: { field: Field; sg: Suggestion; pinned: boolean } | null = null;
  let panelOpen = false;
  let typingUntil = 0;
  let raf = 0, hideTimer = 0, showTimer = 0, toastTimer = 0;

  const on = (): boolean => siteEnabled(HOST, settings.enabled, settings.siteOverrides);

  // ---------------- shadow-DOM UI ----------------
  const host = document.createElement('proofmark-root');
  host.setAttribute('style', 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483646;');
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${CSS}</style><div class="layer"></div><div class="mirror"></div><div class="card" hidden></div><button class="badge" hidden></button><div class="panel" hidden></div><div class="toast" hidden></div>`;
  const q = <T extends Element>(sel: string): T => {
    const el = shadow.querySelector<T>(sel);
    if (!el) throw new Error(`missing ${sel}`);
    return el;
  };
  const layer = q<HTMLDivElement>('.layer');
  const mirror = q<HTMLDivElement>('.mirror');
  const cardEl = q<HTMLDivElement>('.card');
  const badge = q<HTMLButtonElement>('.badge');
  const panel = q<HTMLDivElement>('.panel');
  const toastEl = q<HTMLDivElement>('.toast');
  const mount = (): void => { if (!host.isConnected) (document.body ?? document.documentElement).appendChild(host); };
  // keep focus in the text field while clicking our UI
  for (const el of [cardEl, badge, panel]) el.addEventListener('mousedown', (e) => { if (!(e.target instanceof Element && e.target.closest('select'))) e.preventDefault(); });

  const perf = new PerfMeter(shadow);

  // ---------------- fields ----------------
  const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => scheduleRender()) : null;

  function addField(el: HTMLElement): Field {
    const adapter = el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? textFieldAdapter(el, mirror) : editableAdapter(el);
    const f: Field = { adapter, suggestions: [], stats: null, lastText: null, timer: 0, geo: null };
    fields.set(el, f);
    resizeObs?.observe(el);
    mount();
    return f;
  }
  function removeField(f: Field): void {
    fields.delete(f.adapter.el);
    resizeObs?.unobserve(f.adapter.el);
    clearTimeout(f.timer);
    if (active === f) { active = null; closePanel(); }
    if (card?.field === f) hideCard(true);
    scheduleRender();
  }
  function clearAll(): void {
    for (const f of [...fields.values()]) removeField(f);
    layer.replaceChildren(); rendered = []; badge.hidden = true; closePanel(); hideCard(true);
  }
  function fieldFor(node: EventTarget | null): Field | null {
    let n: Node | null = node instanceof Node ? node : null;
    while (n) {
      if (n instanceof HTMLElement) { const f = fields.get(n); if (f) return f; }
      n = n.parentNode ?? (n instanceof ShadowRoot ? n.host : null);
    }
    return null;
  }

  /** Find fields: on load, then cheaply on idle (no page-wide MutationObserver, spec §5.6). */
  function scan(): void {
    if (!on()) return;
    for (const f of [...fields.values()]) if (!f.adapter.el.isConnected) removeField(f);
    const candidates: Element[] = [...document.querySelectorAll(FIELD_SELECTOR)];
    if (document.designMode === 'on' && document.body) candidates.push(document.body);
    for (const c of candidates) {
      const el = editableFrom(c);
      if (el && !fields.has(el) && isShown(el)) addField(el);
    }
    queueChecks();
  }

  // ---------------- checking ----------------
  const idle = (cb: (d: IdleDeadline) => void): void => {
    if ('requestIdleCallback' in window) requestIdleCallback(cb, { timeout: 500 });
    else setTimeout(() => cb({ didTimeout: true, timeRemaining: () => 8 }), 16);
  };
  const queue: Field[] = [];
  function queueChecks(): void {
    // the focused field first, then visible fields, then the rest (spec §3 rule 3)
    const pending = [...fields.values()].filter((f) => f.lastText === null && !queue.includes(f));
    const vis = (f: Field): number => (f === active ? 0 : inViewport(f.adapter.viewport()) ? 1 : 2);
    pending.sort((a, b) => vis(a) - vis(b));
    queue.push(...pending);
    if (queue.length) idle(drain);
  }
  function drain(d: IdleDeadline): void {
    do {
      const f = queue.shift();
      if (f && fields.has(f.adapter.el)) check(f, true);
    } while (queue.length && d.timeRemaining() > 4);
    if (queue.length) idle(drain);
  }
  function checkAll(): void { for (const f of fields.values()) check(f, true); }

  function check(f: Field, force: boolean): void {
    if (!on() || !fields.has(f.adapter.el)) return;
    if (!f.adapter.el.isConnected) { removeField(f); return; }
    const text = f.adapter.getText();
    if (!force && text === f.lastText) return;
    f.lastText = text;
    if (text.length > MAX_CHARS || !text.trim()) { f.suggestions = []; f.stats = null; scheduleRender(); return; }
    const t0 = performance.now();
    const res = runRules(text, settings, { multiline: f.adapter.multiline, host: HOST, dictionary, dismissed, suppressed });
    perf.record('check', performance.now() - t0);
    f.suggestions = res.suggestions;
    f.stats = res.stats;
    if (!active && f.suggestions.length) pickActive();
    scheduleRender();
  }
  function onInput(f: Field): void {
    const t0 = performance.now();
    const text = f.adapter.getText();
    if (f.lastText !== null && text !== f.lastText) {
      f.suggestions = rebase(f.suggestions, f.lastText, text);
      f.lastText = text;
      // the rebased suggestions belong to the new text; the debounced check refreshes them
    }
    typingUntil = performance.now() + 700;
    clearTimeout(f.timer);
    // longer documents wait for a longer pause so a full check never lands mid-typing
    f.timer = window.setTimeout(() => check(f, true), T0_DEBOUNCE_MS + Math.min(850, Math.floor(text.length / 60)));
    scheduleRender();
    perf.inputHandled(performance.now() - t0);
  }

  function pickActive(): void {
    let best: Field | null = null, score = -1;
    for (const f of fields.values()) {
      const vp = f.adapter.viewport();
      if (!inViewport(vp) || vp.width < 40) continue;
      const s = (f.suggestions.length ? 1e9 : 0) + vp.width * vp.height;
      if (s > score) { best = f; score = s; }
    }
    active = best;
  }

  // ---------------- rendering ----------------
  const inViewport = (vp: Box): boolean => vp.bottom > 0 && vp.top < innerHeight && vp.right > 0 && vp.left < innerWidth && vp.width > 1;
  function scheduleRender(): void {
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; const t0 = performance.now(); render(); perf.rendered(performance.now() - t0); });
  }
  function colorOf(c: Category): string { return CATEGORY_INFO[c].color; }
  function render(): void {
    if (active && !fields.has(active.adapter.el)) active = null;
    if (!active) pickActive();
    rendered = [];
    const frag = document.createDocumentFragment();
    for (const f of fields.values()) {
      if (!f.suggestions.length) continue;
      const vp = f.adapter.viewport();
      if (!inViewport(vp)) continue; // off-screen fields are measured when they scroll in
      const el = f.adapter.el;
      const key = `${vp.left},${vp.top},${vp.width},${vp.height},${el.scrollTop},${el.scrollLeft},${f.lastText?.length ?? 0},${innerWidth},${innerHeight}`;
      let rects: Box[][];
      if (f.geo && f.geo.key === key && f.geo.list === f.suggestions && f.adapter.getText() === f.lastText) rects = f.geo.rects;
      else {
        rects = f.adapter.rectsFor(f.suggestions.map((s) => [s.start, s.end] as const));
        f.geo = { key, list: f.suggestions, rects };
      }
      f.suggestions.forEach((sg, k) => {
        const rs = rects[k] ?? [];
        rendered.push({ field: f, sg, rects: rs });
        const color = colorOf(sg.category);
        const isOn = hovered?.id === sg.id || card?.sg.id === sg.id;
        for (const r of rs) {
          if (isOn) {
            const hl = document.createElement('div');
            hl.className = 'hl';
            Object.assign(hl.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, background: `${color}29` });
            frag.appendChild(hl);
          }
          const u = document.createElement('div');
          u.className = sg.replacements.length ? 'ul' : 'ul advice';
          Object.assign(u.style, { left: `${r.left}px`, top: `${r.bottom - 2}px`, width: `${r.width}px` });
          u.style.setProperty('--c', color);
          frag.appendChild(u);
        }
      });
    }
    layer.replaceChildren(frag);
    renderBadge();
    if (panelOpen) renderPanel();
    if (card) {
      const c = card;
      const still = rendered.find((x) => x.sg.id === c.sg.id);
      if (!still?.rects.length) hideCard(true); else positionCard(still.rects);
    }
  }

  function renderBadge(): void {
    const f = active;
    const vp = f?.adapter.viewport();
    if (!f || !vp || f.lastText === null || vp.width <= 40 || vp.height <= 14 || !inViewport(vp)) { badge.hidden = true; return; }
    badge.hidden = false;
    const n = f.suggestions.length;
    const top = f.suggestions.reduce<Category | null>((best, s) => (!best || CATEGORY_INFO[s.category].priority < CATEGORY_INFO[best].priority ? s.category : best), null);
    badge.className = `badge ${n ? 'has' : 'ok'}${performance.now() < typingUntil ? ' typing' : ''}`;
    badge.style.setProperty('--bc', top ? colorOf(top) : '#e5484d');
    badge.innerHTML = n ? `<span>${n > 99 ? '99+' : n}</span>` : CHECK_SVG;
    badge.title = n ? `${n} suggestion${n > 1 ? 's' : ''}: click to review` : 'Looks good!';
    const size = vp.height < 36 ? 18 : 26;
    badge.style.width = badge.style.height = `${size}px`;
    badge.style.fontSize = `${size < 20 ? 9 : 11}px`;
    badge.style.left = `${Math.min(vp.right, innerWidth) - size - 6}px`;
    badge.style.top = `${vp.height < 36 ? vp.top + (vp.height - size) / 2 : Math.min(vp.bottom, innerHeight) - size - 6}px`;
  }

  // ---------------- card ----------------
  /** narrowest suggestion under the pointer wins (a word inside a flagged sentence) */
  function hitTest(x: number, y: number): Rendered | null {
    let best: Rendered | null = null;
    for (const it of rendered) {
      if (it.rects.some((r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top && y <= r.bottom + 3) && (!best || it.sg.end - it.sg.start < best.sg.end - best.sg.start)) best = it;
    }
    return best;
  }
  document.addEventListener('mousemove', (e) => {
    if (!rendered.length) return;
    if (e.composedPath().includes(cardEl)) { clearTimeout(hideTimer); return; }
    const hit = hitTest(e.clientX, e.clientY);
    if (hit) {
      clearTimeout(hideTimer);
      if (card?.sg.id !== hit.sg.id && !card?.pinned) {
        clearTimeout(showTimer);
        hovered = hit.sg; scheduleRender();
        showTimer = window.setTimeout(() => showCard(hit, false), card ? 0 : 140);
      }
    } else {
      clearTimeout(showTimer);
      if (hovered && hovered.id !== card?.sg.id) { hovered = null; scheduleRender(); }
      if (card && !card.pinned) { clearTimeout(hideTimer); hideTimer = window.setTimeout(() => hideCard(), 350); }
    }
  }, { passive: true, capture: true });
  // a click on an underline pins the card (keyboard shortcuts then apply)
  document.addEventListener('click', (e) => {
    if (e.composedPath().includes(host)) return;
    const hit = rendered.length ? hitTest(e.clientX, e.clientY) : null;
    if (hit) showCard(hit, true);
    else if (card?.pinned) hideCard();
  }, true);

  function showCard(it: Rendered, pinned: boolean): void {
    clearTimeout(showTimer); clearTimeout(hideTimer);
    if (!pinned && card?.pinned) return;
    const { field: f, sg } = it;
    card = { field: f, sg, pinned };
    hovered = sg;
    active = f;
    const info = CATEGORY_INFO[sg.category];
    const text = f.lastText ?? '';
    const reps = sg.replacements;
    const pv = reps.length ? previewHTML(text, sg, 0) : null;
    const spelling = sg.checkId === 'SPELL_TYPO';
    cardEl.className = `card${pinned ? ' pinned' : ''}`;
    cardEl.innerHTML = `
      <div class="head"><span class="dot" style="background:${info.color}"></span><span>${esc(info.label)}${sg.label ? ` · ${esc(sg.label)}` : ''}</span><button class="x" title="Close (Esc)" data-act="close">×</button></div>
      <div class="title">${esc(sg.title)}</div>
      ${pv ? `<button class="preview" data-act="accept" data-k="0" title="Accept">${pv.html}</button>
        ${reps.length > 1 ? `<div class="alts"><span>${pv.rewrite ? 'Other rewrites:' : 'Other options:'}</span>${reps.slice(1).map((r, k) => `<button class="alt" data-act="accept" data-k="${k + 1}">${r ? esc(trunc(r, pv.rewrite ? 46 : 40)) : '<i>remove</i>'}</button>`).join('')}</div>` : ''}`
        : `<div class="preview static">${contextHTML(text, sg)}</div>`}
      ${sg.explanation ? `<div class="msg">${esc(sg.explanation)}</div>` : ''}
      <div class="more" hidden>${esc(sg.learnMore ?? '')}</div>
      <div class="actions">
        ${reps.length ? '<button class="accept" data-act="accept" data-k="0">Accept</button>' : ''}
        <button data-act="dismiss">Dismiss</button>
        ${spelling ? '<button data-act="dict">Add to dictionary</button>' : ''}
        ${sg.learnMore ? '<button data-act="learn">Learn more</button>' : ''}
      </div>
      ${pinned ? `<div class="hint"><kbd>Enter</kbd> accept · <kbd>Tab</kbd> next · <kbd>Esc</kbd> close</div>` : ''}`;
    cardEl.hidden = false;
    positionCard(it.rects);
    scheduleRender();
  }
  function positionCard(rects: Box[]): void {
    const first = rects[0], last = rects[rects.length - 1];
    if (!first || !last) return;
    const cw = Math.min(380, innerWidth - 16);
    cardEl.style.width = `${cw}px`;
    const ch = cardEl.offsetHeight || 180;
    const left = Math.min(Math.max(8, first.left - 12), innerWidth - cw - 8);
    let top = last.bottom + 8;
    if (top + ch > innerHeight - 8) top = Math.max(8, first.top - ch - 8);
    cardEl.style.left = `${left}px`; cardEl.style.top = `${top}px`;
  }
  function hideCard(immediate = false): void {
    clearTimeout(hideTimer); clearTimeout(showTimer);
    if (!card && cardEl.hidden) return;
    card = null; hovered = null;
    cardEl.hidden = true;
    if (!immediate) scheduleRender();
  }
  cardEl.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  cardEl.addEventListener('mouseleave', () => { if (!card?.pinned) hideTimer = window.setTimeout(() => hideCard(), 300); });
  cardEl.addEventListener('mouseover', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('.alt') : null;
    if (!b || !card) return;
    const pv = cardEl.querySelector('.preview');
    if (pv) pv.innerHTML = previewHTML(card.field.lastText ?? '', card.sg, Number(b.dataset['k'])).html;
  });
  cardEl.addEventListener('mouseout', (e) => {
    const b = e.target instanceof Element ? e.target.closest('.alt') : null;
    if (!b || !card) return;
    const pv = cardEl.querySelector('.preview');
    if (pv) pv.innerHTML = previewHTML(card.field.lastText ?? '', card.sg, 0).html;
  });
  cardEl.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
    if (!b || !card) return;
    const { field: f, sg } = card;
    switch (b.dataset['act']) {
      case 'close': hideCard(); break;
      case 'accept': accept(f, sg, Number(b.dataset['k'] ?? 0)); break;
      case 'dismiss': void dismiss(f, sg); break;
      case 'dict': void addToDictionary(sg.original); break;
      case 'learn': { const m = cardEl.querySelector<HTMLElement>('.more'); if (m) m.hidden = !m.hidden; break; }
    }
  });

  // keyboard (spec §7): only while a card is pinned, so normal typing is never hijacked
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (card) { hideCard(); e.stopPropagation(); }
      if (panelOpen) closePanel();
      return;
    }
    if (!card?.pinned) return;
    if (e.key === 'Enter' && !e.shiftKey && card.sg.replacements.length) {
      e.preventDefault(); e.stopPropagation();
      accept(card.field, card.sg, 0);
    } else if (e.key === 'Tab') {
      e.preventDefault(); e.stopPropagation();
      step(card.field, card.sg, e.shiftKey ? -1 : 1);
    }
  }, true);
  function step(f: Field, from: Suggestion | null, dir: 1 | -1): void {
    const list = f.suggestions;
    if (!list.length) { hideCard(); return; }
    let idx = from ? list.findIndex((s) => s.id === from.id) : -1;
    if (idx === -1 && from) idx = list.findIndex((s) => s.start >= from.start) - (dir > 0 ? 1 : 0);
    const next = list[(idx + dir + list.length) % list.length];
    if (!next) return;
    let it = rendered.find((r) => r.sg.id === next.id);
    if (!it?.rects.length) {
      // bring it into view, then measure again
      const rects = f.adapter.rectsFor([[next.start, next.end]])[0] ?? [];
      if (!rects.length) f.adapter.el.scrollIntoView({ block: 'center' });
      render();
      it = rendered.find((r) => r.sg.id === next.id);
    }
    if (it?.rects.length) showCard(it, true);
  }

  // ---------------- actions ----------------
  function accept(f: Field, sg: Suggestion, k: number): void {
    if (!fields.has(f.adapter.el)) return;
    const text = f.adapter.getText();
    if (text.slice(sg.fixStart, sg.fixEnd) !== sg.original) { hideCard(); check(f, true); return; }
    const wasPinned = card?.pinned ?? false;
    hideCard(true);
    f.adapter.replace(sg.fixStart, sg.fixEnd, sg.replacements[k] ?? '');
    f.suggestions = f.suggestions.filter((s) => s.id !== sg.id);
    check(f, true);
    if (wasPinned) {
      // move on to the next suggestion after this one
      const next = f.suggestions.find((s) => s.start >= sg.fixStart);
      if (next) { render(); const it = rendered.find((r) => r.sg.id === next.id); if (it?.rects.length) showCard(it, true); }
    }
  }
  /** spec §5.7: apply from last to first so offsets stay valid */
  function acceptAll(f: Field, category: Category | null): void {
    const todo = f.suggestions.filter((s) => s.replacements.length && (!category || s.category === category)).sort((a, b) => b.fixStart - a.fixStart);
    let floor = Infinity;
    for (const s of todo) {
      if (Math.max(s.fixEnd, s.end) > floor) continue;
      if (f.adapter.getText().slice(s.fixStart, s.fixEnd) !== s.original) continue;
      f.adapter.replace(s.fixStart, s.fixEnd, s.replacements[0] ?? '');
      floor = Math.min(s.fixStart, s.start);
    }
    check(f, true);
  }
  async function dismiss(f: Field, sg: Suggestion): Promise<void> {
    const key = dismissalKey(sg);
    dismissed.add(key);
    f.suggestions = f.suggestions.filter((s) => s.id !== sg.id);
    hideCard();
    scheduleRender();
    try {
      const r = await send({ type: 'dismissals/add', key, checkId: sg.checkId, host: HOST });
      applyDismissals(r.keys, r.suppressed);
      if (r.newlySuppressed) { toast('Got it. We’ll show fewer of these on this site.'); checkAll(); }
    } catch { /* extension reloaded: keep the local dismissal */ }
  }
  async function addToDictionary(word: string): Promise<void> {
    const w = word.trim().toLowerCase();
    if (!dictionary.includes(w)) dictionary = [...dictionary, w];
    hideCard();
    checkAll();
    try { dictionary = (await send({ type: 'dictionary/add', word: w })).words; } catch { /* keep local copy */ }
  }
  function applyDismissals(keys: string[], supp: string[]): void {
    dismissed = new Set(keys);
    suppressed = new Set(supp.filter((k) => k.startsWith(`${HOST}|`)).map((k) => k.slice(HOST.length + 1)));
  }
  function toast(msg: string): void {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 3200);
  }

  // ---------------- panel ----------------
  badge.addEventListener('click', () => { panelOpen = !panelOpen; panel.hidden = !panelOpen; if (panelOpen) renderPanel(); });
  function closePanel(): void { panelOpen = false; panel.hidden = true; }
  const opt = (values: readonly string[], cur: string): string => values.map((v) => `<option value="${v}"${v === cur ? ' selected' : ''}>${v[0]?.toUpperCase()}${v.slice(1)}</option>`).join('');
  function renderPanel(): void {
    const f = active;
    if (!f) { closePanel(); return; }
    const list = f.suggestions;
    const st = f.stats;
    const scroll = panel.scrollTop;
    const groups = CATEGORIES.map((c) => ({ c, items: list.filter((s) => s.category === c) })).filter((g) => g.items.length);
    panel.innerHTML = `
      <div class="ph"><b>Proofmark</b><span class="n">${list.length ? `${list.length} suggestion${list.length > 1 ? 's' : ''}` : 'All clear'}</span><button class="x" data-act="close">×</button></div>
      <div class="goals">
        <label>Domain<select data-goal="domain">${opt(DOMAINS, settings.goals.domain)}</select></label>
        <label>Formality<select data-goal="formality">${opt(FORMALITIES, settings.goals.formality)}</select></label>
      </div>
      ${st ? `<div class="stats">
        <div><small>Readability</small><b>${st.fleschReadingEase}</b><em>${esc(st.readabilityLabel)}</em><div class="bar"><i style="width:${st.fleschReadingEase}%"></i></div></div>
        <div><small>Grade level</small><b>${st.gradeLevel}</b><em>${st.avgSentenceLength} words / sentence</em></div>
        <div><small>Words</small><b>${st.words}</b><em>${Math.max(1, Math.round(st.readingTimeSec / 60))} min read</em></div>
        <div><small>Sounds</small><b class="tone">${esc(st.tone)}</b></div>
      </div>` : ''}
      ${groups.map(({ c, items }) => {
        const fixable = items.filter((s) => s.replacements.length).length;
        return `<div class="group"><div class="gh"><span class="dot" style="background:${colorOf(c)}"></span>${esc(CATEGORY_INFO[c].label)}<span class="cnt">${items.length}</span>${fixable > 1 ? `<button class="all" data-act="all" data-cat="${c}">Accept all ${fixable}</button>` : ''}</div>
          <div class="list">${items.map((s) => `<button class="item" data-act="item" data-id="${esc(s.id)}"><span class="it"><b>${esc(s.title)}</b><span>${s.replacements.length ? `<s>${esc(trunc(s.original))}</s> → <u>${esc(trunc(s.replacements[0] ?? '') || 'remove')}</u>` : esc(trunc(s.original, 50))}</span></span></button>`).join('')}</div></div>`;
      }).join('') || '<div class="empty">No issues found. Nice writing!</div>'}`;
    panel.scrollTop = scroll;
    const vp = f.adapter.viewport();
    const pw = Math.min(330, innerWidth - 16);
    panel.style.width = `${pw}px`;
    const ph = Math.min(panel.offsetHeight || 460, innerHeight - 16);
    let left = Math.min(Math.max(8, vp.right - pw), innerWidth - pw - 8);
    let top = vp.bottom + 8;
    if (top + ph > innerHeight - 8) top = Math.max(8, vp.top - ph - 8);
    if (top < 8 || (top < vp.bottom && top + ph > vp.top)) { top = 8; left = innerWidth - pw - 8; }
    panel.style.left = `${left}px`; panel.style.top = `${top}px`;
  }
  panel.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
    const f = active;
    if (!b || !f) return;
    const act = b.dataset['act'];
    if (act === 'close') closePanel();
    else if (act === 'all') acceptAll(f, (b.dataset['cat'] as Category | undefined) ?? null);
    else if (act === 'item') {
      const sg = f.suggestions.find((s) => s.id === b.dataset['id']);
      if (!sg) return;
      const it = rendered.find((r) => r.sg.id === sg.id);
      if (it?.rects.length) showCard(it, true); else step(f, { ...sg, id: '' }, 1);
    }
  });
  panel.addEventListener('mouseover', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('.item') : null;
    const sg = b && active ? active.suggestions.find((s) => s.id === b.dataset['id']) ?? null : null;
    if (sg?.id !== hovered?.id) { hovered = sg; scheduleRender(); }
  });
  panel.addEventListener('change', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLSelectElement)) return;
    const k = t.dataset['goal'];
    if (k === 'domain' || k === 'formality') void saveSettings({ goals: { ...settings.goals, [k]: t.value } });
  });

  // ---------------- events ----------------
  document.addEventListener('focusin', (e) => {
    const t = e.composedPath()[0] ?? e.target;
    if (t === host || (t instanceof Node && t.getRootNode() === shadow)) return;
    let f = fieldFor(t);
    if (!f && on()) {
      // lazy attach on focus (fields the scan hasn't seen yet)
      const el = editableFrom(t);
      if (el) { f = addField(el); check(f, true); }
    }
    if (f && active !== f) { active = f; if (panelOpen) renderPanel(); scheduleRender(); }
  }, true);
  document.addEventListener('input', (e) => {
    const f = fieldFor(e.composedPath()[0] ?? e.target);
    if (f) onInput(f);
  }, true);
  window.addEventListener('scroll', scheduleRender, { passive: true, capture: true });
  window.addEventListener('resize', scheduleRender, { passive: true });
  document.addEventListener('mousedown', (e) => { if (panelOpen && !e.composedPath().includes(host)) closePanel(); }, true);

  // polling fallback: programmatic value changes, new fields, layout shifts (spec §5.6)
  window.setInterval(() => {
    if (document.hidden || !on()) return;
    for (const f of [...fields.values()]) {
      if (!f.adapter.el.isConnected) { removeField(f); continue; }
      if (f.lastText !== null && f.adapter.getText() !== f.lastText) onInput(f);
    }
    scheduleRender();
  }, 1000);
  window.setInterval(() => { if (!document.hidden) idle(() => scan()); }, RESCAN_MS);

  onSettingsChanged((s) => {
    const wasOn = on();
    settings = s;
    perf.enable(s.showPerfOverlay);
    if (!on()) { clearAll(); return; }
    if (!wasOn) scan();
    checkAll();
  });

  void (async () => {
    try { settings = await loadSettings(); } catch { /* defaults */ }
    perf.enable(settings.showPerfOverlay);
    if (!on()) return;
    try {
      const [d, dm] = await Promise.all([send({ type: 'dictionary/list' }), send({ type: 'dismissals/list' })]);
      dictionary = d.words;
      applyDismissals(dm.keys, dm.suppressed);
    } catch { /* service worker unavailable: run without them */ }
    scan();
    const f = fieldFor(document.activeElement);
    if (f) active = f;
  })();
}

start();
