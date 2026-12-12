/* Proofmark content script: finds every editable text field on the page, checks each one as soon
 * as the page loads (and again as it changes), draws underlines, shows a hover card with the fix,
 * and applies the fix on click. */
(function () {
  if (window.__proofmarkLoaded) return;
  window.__proofmarkLoaded = true;
  if (/^(docs|sheets|slides)\.google\.com$/.test(location.hostname)) return; // canvas-rendered editors: use the Proofmark editor page instead

  const Engine = globalThis.GrammarEngine;
  const CATS = Engine.CATEGORIES;
  const MAX_CHARS = 120000;
  const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;
  const IS_EDITOR_PAGE = !!document.querySelector('meta[name="proofmark-editor"]');

  const DEFAULTS = {
    enabled: true, tone: 'neutral', domain: 'general', dialect: 'auto', disabledSites: [], useLanguageTool: false, colorByCategory: false,
    dictionary: [], categories: Object.fromEntries(Object.keys(CATS).map((c) => [c, true]))
  };
  let settings = JSON.parse(JSON.stringify(DEFAULTS));
  const ignored = new Set();

  const fields = new Map();  // element -> Field
  let active = null;         // Field the badge/panel belong to
  let rendered = [];         // [{field, issue, rects}]
  let hovered = null;
  let cardIssue = null, cardField = null;
  let panelOpen = false;
  let hideTimer = 0, showTimer = 0, raf = 0, scanTimer = 0;

  // ---------------- settings ----------------
  function normalize(s) {
    const out = Object.assign({}, DEFAULTS, s);
    out.categories = Object.assign({}, DEFAULTS.categories, s.categories);
    return out;
  }
  function loadSettings(cb) {
    if (!hasChrome) return cb();
    chrome.storage.sync.get(DEFAULTS, (s) => { settings = normalize(s); cb(); });
  }
  function saveSettings(patch) {
    Object.assign(settings, patch);
    if (hasChrome) chrome.storage.sync.set(patch);
  }
  const siteDisabled = () => !settings.enabled || (!IS_EDITOR_PAGE && settings.disabledSites.includes(location.hostname));
  if (hasChrome) chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const k in changes) settings[k] = changes[k].newValue;
    settings = normalize(settings);
    if (siteDisabled()) { clearAll(); return; }
    fields.forEach((f) => { f.ltIssues = []; });
    scan(); checkAll(true);
  });

  // ---------------- UI shell (shadow DOM) ----------------
  const host = document.createElement('proofmark-root');
  host.setAttribute('style', 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483646;');
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${CSS()}</style>
    <div class="layer"></div>
    <div class="mirror"></div>
    <div class="card" hidden></div>
    <button class="badge" hidden title="Proofmark"></button>
    <div class="panel" hidden></div>`;
  const layer = shadow.querySelector('.layer');
  const mirror = shadow.querySelector('.mirror');
  const card = shadow.querySelector('.card');
  const badge = shadow.querySelector('.badge');
  const panel = shadow.querySelector('.panel');
  const mountHost = () => { if (!host.isConnected) (document.body || document.documentElement).appendChild(host); };

  // keep focus in the text field while clicking our UI
  [card, badge, panel].forEach((el) => el.addEventListener('mousedown', (e) => { if (!e.target.closest('select')) e.preventDefault(); }));

  // ---------------- field adapters ----------------
  const MIRROR_PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontStretch', 'fontKerning', 'fontFeatureSettings', 'letterSpacing', 'wordSpacing', 'lineHeight', 'textTransform', 'textIndent', 'textAlign', 'tabSize', 'direction', 'whiteSpace', 'overflowWrap', 'wordBreak', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];

  function TextFieldAdapter(el) {
    const isInput = el.tagName === 'INPUT';
    return {
      el, kind: 'text',
      getText: () => el.value,
      viewport() {
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
        return { left: r.left + bl, top: r.top + bt, width: el.clientWidth, height: el.clientHeight, right: r.left + bl + el.clientWidth, bottom: r.top + bt + el.clientHeight };
      },
      rectsFor(ranges) {
        const cs = getComputedStyle(el);
        const vp = this.viewport();
        const ms = mirror.style;
        MIRROR_PROPS.forEach((p) => (ms[p] = cs[p]));
        const pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight), pt = parseFloat(cs.paddingTop), pb = parseFloat(cs.paddingBottom);
        ms.left = vp.left + 'px'; ms.top = vp.top + 'px';
        ms.width = Math.max(0, vp.width - pl - pr) + 'px';
        ms.height = Math.max(0, vp.height - pt - pb) + 'px';
        if (isInput) { ms.whiteSpace = 'pre'; ms.lineHeight = Math.max(0, vp.height - pt - pb) + 'px'; ms.overflowWrap = 'normal'; }
        const text = el.value;
        mirror.textContent = text + (text.endsWith('\n') ? ' ' : '') || ' ';
        mirror.scrollTop = el.scrollTop; mirror.scrollLeft = el.scrollLeft;
        const node = mirror.firstChild;
        const r = document.createRange();
        return ranges.map(([s, e]) => {
          try {
            r.setStart(node, Math.min(s, text.length)); r.setEnd(node, Math.min(e, text.length));
            return clip(Array.from(r.getClientRects()), vp);
          } catch (_) { return []; }
        });
      },
      replace(start, end, text) {
        el.focus();
        el.setSelectionRange(start, end);
        let ok = false;
        try { ok = text ? document.execCommand('insertText', false, text) : document.execCommand('delete'); } catch (_) {}
        if (!ok || el.value.slice(start, start + text.length) !== text) {
          el.setRangeText(text, start, end, 'end');
          el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: text }));
        }
      }
    };
  }

  const BLOCKS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TR', 'TABLE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'DD', 'DT', 'FIGCAPTION']);
  function EditableAdapter(root) {
    let model = null;
    function build() {
      let text = '';
      const segs = [];
      (function walk(n) {
        for (let c = n.firstChild; c; c = c.nextSibling) {
          if (c.nodeType === 3) { segs.push({ node: c, start: text.length, len: c.data.length }); text += c.data; }
          else if (c.nodeType === 1) {
            const tag = c.tagName;
            if (tag === 'BR') { text += '\n'; continue; }
            if (tag === 'SCRIPT' || tag === 'STYLE' || c.getAttribute('contenteditable') === 'false' || c.hidden) { text += ' '; continue; }
            const block = BLOCKS.has(tag);
            if (block && text && !text.endsWith('\n')) text += '\n';
            walk(c);
            if (block && text && !text.endsWith('\n')) text += '\n';
          }
        }
      })(root);
      model = { text, segs };
      return model;
    }
    function locate(off, preferNext) {
      const segs = model.segs;
      for (let k = 0; k < segs.length; k++) {
        const s = segs[k];
        if (off >= s.start && off <= s.start + s.len) {
          if (preferNext && off === s.start + s.len && segs[k + 1] && segs[k + 1].start === off) continue;
          return { node: s.node, offset: off - s.start };
        }
      }
      return null;
    }
    function domRange(start, end) {
      if (!model) build();
      const a = locate(start, true), b = locate(end, false);
      if (!a || !b) return null;
      const r = document.createRange();
      try { r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset); } catch (_) { return null; }
      return r;
    }
    return {
      el: root, kind: 'editable',
      getText: () => build().text,
      viewport() {
        const r = root.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
      },
      rectsFor(ranges) {
        build();
        const vp = this.viewport();
        return ranges.map(([s, e]) => { const r = domRange(s, e); return r ? clip(Array.from(r.getClientRects()), vp) : []; });
      },
      replace(start, end, text) {
        build();
        const r = domRange(start, end);
        if (!r) return;
        root.focus();
        const sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(r);
        let ok = false;
        try { ok = text ? document.execCommand('insertText', false, text) : document.execCommand('delete'); } catch (_) {}
        if (!ok) {
          r.deleteContents();
          if (text) r.insertNode(document.createTextNode(text));
          root.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: text }));
        }
      }
    };
  }

  function clip(rects, vp) {
    const out = [];
    for (const r of rects) {
      if (r.width < 1 && r.height < 1) continue;
      const left = Math.max(r.left, vp.left), right = Math.min(r.right, vp.right);
      const top = Math.max(r.top, vp.top - 1), bottom = Math.min(r.bottom, vp.bottom + 1);
      if (right - left < 1 || bottom - top < 4) continue;
      out.push({ left, right, top, bottom, width: right - left, height: bottom - top });
    }
    // merge rects on the same line that touch (inline elements split ranges)
    out.sort((a, b) => a.top - b.top || a.left - b.left);
    const merged = [];
    for (const r of out) {
      const last = merged[merged.length - 1];
      if (last && Math.abs(last.top - r.top) < 3 && r.left - last.right < 2) { last.right = Math.max(last.right, r.right); last.width = last.right - last.left; last.bottom = Math.max(last.bottom, r.bottom); last.height = last.bottom - last.top; }
      else merged.push(Object.assign({}, r));
    }
    return merged;
  }

  function editableFrom(target) {
    if (!target || target.nodeType !== 1) return null;
    if (target.closest && target.closest('.CodeMirror, .cm-editor, .monaco-editor, .ace_editor, [data-gramm="false"], [data-proofmark="off"]')) return null;
    if (target.tagName === 'TEXTAREA') return target.readOnly || target.disabled ? null : target;
    if (target.tagName === 'INPUT') {
      const t = (target.getAttribute('type') || 'text').toLowerCase();
      return (t === 'text' || t === 'search') && !target.readOnly && !target.disabled && target.autocomplete !== 'username' ? target : null;
    }
    if (target.isContentEditable) {
      let root = target;
      while (root.parentElement && root.parentElement.isContentEditable) root = root.parentElement;
      return root;
    }
    return null;
  }

  // ---------------- discovering fields ----------------
  const SELECTOR = 'textarea, input:not([type]), input[type="text"], input[type="search"], [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';
  function isShown(el) {
    if (!el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  function scan() {
    if (siteDisabled()) return;
    const found = new Set();
    const roots = Array.from(document.querySelectorAll(SELECTOR));
    if (document.designMode === 'on' && document.body) roots.push(document.body);
    for (const t of roots) {
      const el = editableFrom(t);
      if (el && !found.has(el)) found.add(el);
    }
    // drop fields that left the page
    for (const [el, f] of fields) if (!el.isConnected) removeField(f);
    for (const el of found) if (!fields.has(el) && isShown(el)) addField(el);
    if (fields.size) mountHost();
    queueChecks();
  }
  function scheduleScan() { clearTimeout(scanTimer); scanTimer = setTimeout(scan, 400); }

  const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => scheduleRender()) : null;
  function addField(el) {
    const isText = el.tagName === 'TEXTAREA' || el.tagName === 'INPUT';
    const f = {
      el, adapter: isText ? TextFieldAdapter(el) : EditableAdapter(el), multiline: el.tagName !== 'INPUT',
      issues: [], stats: null, lastText: null, ltIssues: [], checkTimer: 0, ltTimer: 0
    };
    fields.set(el, f);
    if (resizeObs) resizeObs.observe(el);
    return f;
  }
  function removeField(f) {
    fields.delete(f.el);
    if (resizeObs) resizeObs.unobserve(f.el);
    clearTimeout(f.checkTimer); clearTimeout(f.ltTimer);
    if (active === f) { active = null; panelOpen = false; panel.hidden = true; }
    if (cardField === f) hideCard(true);
    scheduleRender();
  }
  function clearAll() {
    for (const f of Array.from(fields.values())) removeField(f);
    layer.innerHTML = ''; rendered = []; badge.hidden = true; panel.hidden = true; panelOpen = false; hideCard(true);
  }
  function fieldFor(node) {
    for (let n = node; n; n = n.parentNode || (n.host !== undefined ? n.host : null)) {
      if (n.nodeType === 1 && fields.has(n)) return fields.get(n);
      if (n === document) break;
    }
    return null;
  }

  // check fields one after another in idle time so a page full of fields doesn't freeze
  let queue = [];
  const idle = window.requestIdleCallback || ((cb) => setTimeout(() => cb({ timeRemaining: () => 8 }), 16));
  function queueChecks() {
    for (const f of fields.values()) if (f.lastText === null && !queue.includes(f)) queue.push(f);
    if (queue.length) idle(drain);
  }
  function drain(deadline) {
    while (queue.length && (deadline.timeRemaining() > 2 || queue.length === fields.size)) {
      const f = queue.shift();
      if (fields.has(f.el)) runCheck(f, true);
      if (deadline.timeRemaining() <= 2) break;
    }
    if (queue.length) idle(drain);
  }
  function checkAll(force) { fields.forEach((f) => runCheck(f, force)); }

  // ---------------- checking ----------------
  function runCheck(f, force) {
    if (siteDisabled() || !fields.has(f.el)) return;
    if (!f.el.isConnected) { removeField(f); return; }
    const text = f.adapter.getText();
    if (!force && text === f.lastText) { scheduleRender(); return; }
    const prevText = f.lastText || '';
    f.lastText = text;
    if (text.length > MAX_CHARS || !text.trim()) { f.issues = []; f.stats = text.trim() ? Engine.computeStats(text, Engine.splitSentences(text)) : null; scheduleRender(); return; }
    const res = Engine.check(text, { tone: settings.tone, domain: settings.domain, dialect: settings.dialect, multiline: f.multiline, categories: settings.categories, dictionary: settings.dictionary, ignored: Array.from(ignored) });
    f.stats = res.stats;
    if (prevText && f.ltIssues.length) f.ltIssues = shiftIssues(f.ltIssues, prevText, text);
    f.issues = Engine.merge(res.issues, f.ltIssues.filter((i) => settings.categories[i.category] !== false && !ignored.has(i.key)));
    if (!active && f.issues.length) pickActive();
    scheduleRender();
    if (settings.useLanguageTool && hasChrome) {
      clearTimeout(f.ltTimer);
      f.ltTimer = setTimeout(() => runLanguageTool(f, text), 1500);
    }
  }
  function runLanguageTool(f, text) {
    if (!fields.has(f.el) || f.adapter.getText() !== text || text.length > 20000) return;
    chrome.runtime.sendMessage({ type: 'lt-check', text }, (resp) => {
      if (chrome.runtime.lastError || !resp || !resp.ok || !fields.has(f.el) || f.adapter.getText() !== text) return;
      f.ltIssues = Engine.fromLanguageTool(text, resp.matches);
      runCheck(f, true);
    });
  }
  // move existing issues after an edit so underlines don't jump while the re-check is pending
  function shiftIssues(list, a, b) {
    let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0; while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    const aEnd = a.length - s, delta = b.length - a.length;
    return list.filter((i) => Math.max(i.end, i.fixEnd) <= p || Math.min(i.start, i.fixStart) >= aEnd).map((i) => {
      if (i.start < p) return i;
      const o = Object.assign({}, i, { start: i.start + delta, end: i.end + delta, fixStart: i.fixStart + delta, fixEnd: i.fixEnd + delta });
      if (i.ctxStart != null) { o.ctxStart = i.ctxStart + delta; o.ctxEnd = i.ctxEnd + delta; }
      return o;
    });
  }
  function onInput(f) {
    const t = f.adapter.getText();
    if (f.lastText !== null && t !== f.lastText) { f.issues = shiftIssues(f.issues, f.lastText, t); scheduleRender(); }
    clearTimeout(f.checkTimer);
    f.checkTimer = setTimeout(() => runCheck(f, false), 350);
  }

  // the badge and panel follow the focused field; otherwise the largest visible field with suggestions
  function pickActive() {
    let best = null, bestScore = -1;
    for (const f of fields.values()) {
      const vp = f.adapter.viewport();
      if (vp.bottom < 0 || vp.top > innerHeight || vp.width < 40) continue;
      const score = (f.issues.length ? 1e9 : 0) + vp.width * vp.height;
      if (score > bestScore) { best = f; bestScore = score; }
    }
    active = best;
  }

  // ---------------- rendering ----------------
  function scheduleRender() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }
  function render() {
    if (active && !fields.has(active.el)) active = null;
    if (!active) pickActive();
    rendered = [];
    const frag = document.createDocumentFragment();
    for (const f of fields.values()) {
      if (!f.issues.length) continue;
      const vp = f.adapter.viewport();
      if (vp.bottom < 0 || vp.top > innerHeight || vp.right < 0 || vp.left > innerWidth || vp.width < 2) continue;
      const rectLists = f.adapter.rectsFor(f.issues.map((i) => [i.start, i.end]));
      f.issues.forEach((issue, k) => {
        const rects = rectLists[k] || [];
        rendered.push({ field: f, issue, rects });
        const color = settings.colorByCategory ? (CATS[issue.category] || CATS.grammar).color : '#e5484d';
        const isActive = (hovered && hovered.id === issue.id) || (cardIssue && cardIssue.id === issue.id);
        for (const r of rects) {
          if (isActive) {
            const hl = document.createElement('div');
            hl.className = 'hl';
            Object.assign(hl.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', background: hexA(color, 0.16) });
            frag.appendChild(hl);
          }
          const u = document.createElement('div');
          u.className = 'ul' + (issue.replacements.length ? '' : ' advice');
          Object.assign(u.style, { left: r.left + 'px', top: (r.bottom - 2) + 'px', width: r.width + 'px' });
          u.style.setProperty('--c', color);
          frag.appendChild(u);
        }
      });
    }
    layer.replaceChildren(frag);
    renderBadge();
    if (panelOpen) renderPanel();
    if (cardIssue) {
      const still = rendered.find((x) => x.issue.id === cardIssue.id) || rendered.find((x) => x.field === cardField && x.issue.key === cardIssue.key && x.issue.start === cardIssue.start);
      if (!still || !still.rects.length) hideCard(true); else positionCard(still.rects);
    }
  }
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

  function renderBadge() {
    const f = active;
    const vp = f && f.adapter.viewport();
    const visible = !!f && f.lastText !== null && vp.width > 40 && vp.height > 14 && vp.bottom > 0 && vp.top < innerHeight;
    badge.hidden = !visible;
    if (!visible) return;
    const n = f.issues.length;
    const fixable = f.issues.filter((i) => i.replacements.length).length;
    badge.className = 'badge' + (n ? ' has' : ' ok');
    badge.innerHTML = n ? `<span>${n > 99 ? '99+' : n}</span>` : CHECK_SVG;
    badge.title = n ? `${n} suggestion${n > 1 ? 's' : ''}${fixable < n ? ` (${fixable} with automatic fixes)` : ''} — click to review` : 'Looks good!';
    const size = vp.height < 36 ? 18 : 26;
    badge.style.width = badge.style.height = size + 'px';
    badge.style.fontSize = (size < 20 ? 9 : 11) + 'px';
    badge.style.left = (Math.min(vp.right, innerWidth) - size - 6) + 'px';
    badge.style.top = (vp.height < 36 ? vp.top + (vp.height - size) / 2 : Math.min(vp.bottom, innerHeight) - size - 6) + 'px';
  }

  // ---------------- hover card ----------------
  // when ranges nest (a word inside a flagged sentence), the narrowest issue wins
  function hitTest(x, y) {
    let best = null;
    for (const it of rendered) {
      const { issue, rects } = it;
      if (rects.some((r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top && y <= r.bottom + 3) && (!best || issue.end - issue.start < best.issue.end - best.issue.start)) best = it;
    }
    return best;
  }
  document.addEventListener('mousemove', (e) => {
    if (!rendered.length) return;
    const path = e.composedPath ? e.composedPath() : [];
    if (path.includes(card)) { clearTimeout(hideTimer); return; }
    const hit = hitTest(e.clientX, e.clientY);
    if (hit) {
      clearTimeout(hideTimer);
      if (!cardIssue || cardIssue.id !== hit.issue.id) {
        clearTimeout(showTimer);
        hovered = hit.issue; scheduleRender();
        showTimer = setTimeout(() => showCard(hit.field, hit.issue, hit.rects), cardIssue ? 0 : 140);
      }
    } else {
      clearTimeout(showTimer);
      if (hovered && (!cardIssue || hovered.id !== cardIssue.id)) { hovered = null; scheduleRender(); }
      if (cardIssue) { clearTimeout(hideTimer); hideTimer = setTimeout(() => hideCard(), 350); }
    }
  }, { passive: true, capture: true });

  // a click on an underline (without moving the mouse first, e.g. touch) also opens the card
  document.addEventListener('click', (e) => {
    const path = e.composedPath ? e.composedPath() : [];
    if (path.includes(host)) return;
    const hit = rendered.length && hitTest(e.clientX, e.clientY);
    if (hit && (!cardIssue || cardIssue.id !== hit.issue.id)) showCard(hit.field, hit.issue, hit.rects);
  }, true);

  function showCard(f, issue, rects) {
    cardIssue = issue; cardField = f; hovered = issue;
    if (active !== f) { active = f; }
    const cat = CATS[issue.category] || CATS.grammar;
    const reps = issue.replacements;
    const isRewrite = reps.length && (reps[0].length > 40 || issue.ctxStart != null);
    card.innerHTML = `
      <div class="head"><span class="dot" style="background:${cat.color}"></span><span class="cat">${esc(cat.label)}${issue.sub ? ' · ' + esc(issue.sub) : ''}</span><button class="x" title="Close" data-act="close">×</button></div>
      <div class="title">${esc(issue.title)}</div>
      ${reps.length ? `<button class="preview${isRewrite ? ' rewrite' : ''}" data-act="apply" data-k="0" title="Click to apply">${previewHTML(f, issue, 0)}</button>
        ${reps.length > 1 ? `<div class="alts"><span>${isRewrite ? 'Other rewrites:' : 'Other options:'}</span>${reps.slice(1).map((r, k) => `<button class="alt" data-act="apply" data-k="${k + 1}">${r ? esc(trunc(r, isRewrite ? 46 : 40)) : '<i>remove</i>'}</button>`).join('')}</div>` : ''}
        <div class="hint">Click the suggestion to apply it</div>`
        : `<div class="preview static">${contextHTML(f, issue)}</div>`}
      <div class="msg">${esc(issue.message || '')}</div>
      <div class="actions">
        <button data-act="ignore">Ignore</button>
        ${issue.category === 'spelling' && /^misspelling|^missing-apostrophe|^lt-.*(MORFOLOGIK|SPELL)/i.test(issue.rule) ? '<button data-act="dict">Add to dictionary</button>' : ''}
        ${issue.source ? `<span class="src">via ${esc(issue.source)}</span>` : ''}
      </div>`;
    card.hidden = false;
    positionCard(rects);
    scheduleRender();
  }
  function positionCard(rects) {
    if (!rects.length) return;
    const r = rects[0];
    const cw = Math.min(380, innerWidth - 16);
    card.style.width = cw + 'px';
    const ch = card.offsetHeight || 180;
    const last = rects[rects.length - 1];
    let left = Math.min(Math.max(8, r.left - 12), innerWidth - cw - 8);
    let top = last.bottom + 8;
    if (top + ch > innerHeight - 8) top = Math.max(8, r.top - ch - 8);
    card.style.left = left + 'px'; card.style.top = top + 'px';
  }
  function hideCard(immediate) {
    clearTimeout(hideTimer); clearTimeout(showTimer);
    if (!cardIssue && card.hidden) return;
    cardIssue = null; cardField = null; hovered = null;
    card.hidden = true;
    if (!immediate) scheduleRender();
  }
  card.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  card.addEventListener('mouseleave', () => { hideTimer = setTimeout(() => hideCard(), 300); });
  card.addEventListener('mouseover', (e) => {
    const b = e.target.closest('[data-act="apply"]');
    if (!b || !cardIssue) return;
    const pv = card.querySelector('.preview');
    if (pv && b !== pv) { pv.innerHTML = previewHTML(cardField, cardIssue, +b.dataset.k); pv.dataset.k = b.dataset.k; }
  });
  card.addEventListener('mouseout', (e) => {
    const b = e.target.closest('.alt');
    if (!b || !cardIssue) return;
    const pv = card.querySelector('.preview');
    if (pv) { pv.innerHTML = previewHTML(cardField, cardIssue, 0); pv.dataset.k = '0'; }
  });
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || !cardIssue) return;
    const issue = cardIssue, f = cardField;
    const act = b.dataset.act;
    if (act === 'close') hideCard();
    else if (act === 'apply') { applyFix(f, issue, +(b.dataset.k || 0)); }
    else if (act === 'ignore') { ignored.add(issue.key); hideCard(); checkAll(true); }
    else if (act === 'dict') { saveSettings({ dictionary: settings.dictionary.concat(issue.underlined.toLowerCase()) }); hideCard(); checkAll(true); }
  });

  function contextBounds(f, issue) {
    const text = f.lastText || '';
    const a = Math.min(issue.start, issue.fixStart), b = Math.max(issue.end, issue.fixEnd);
    if (issue.ctxStart != null && issue.ctxEnd - issue.ctxStart < 600) {
      // whole-sentence rewrites: show the full sentence
      const s = Math.min(issue.ctxStart, a), e = Math.max(issue.ctxEnd, b);
      return { s, e, pre: false, post: false };
    }
    let s = Math.max(0, a - 38), e = Math.min(text.length, b + 38);
    const lineStart = text.lastIndexOf('\n', a - 1) + 1, lineEnd = text.indexOf('\n', b);
    s = Math.max(s, lineStart); if (lineEnd !== -1) e = Math.min(e, lineEnd);
    if (s > lineStart) { const sp = text.indexOf(' ', s); if (sp !== -1 && sp < a) s = sp + 1; }
    if (lineEnd === -1 ? e < text.length : e < lineEnd) { const sp = text.lastIndexOf(' ', e); if (sp > b) e = sp; }
    return { s, e, pre: s > lineStart, post: lineEnd === -1 ? e < text.length : e < lineEnd };
  }
  // word-level diff (LCS) so a sentence rewrite shows exactly what moves
  function wordDiff(a, b) {
    const A = a.match(/\s+|[\w'’-]+|[^\s\w]/g) || [], B = b.match(/\s+|[\w'’-]+|[^\s\w]/g) || [];
    if (A.length * B.length > 40000) return [['-', a], ['+', b]];
    const n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = [];
    const push = (t, s) => { const l = out[out.length - 1]; if (l && l[0] === t) l[1] += s; else out.push([t, s]); };
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { push('=', A[i]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) push('-', A[i++]);
      else push('+', B[j++]);
    }
    while (i < n) push('-', A[i++]);
    while (j < m) push('+', B[j++]);
    // whitespace-only "=" between changes reads better folded into the change
    for (let k = 1; k < out.length - 1; k++) if (out[k][0] === '=' && /^\s+$/.test(out[k][1]) && out[k - 1][0] !== '=' && out[k + 1][0] !== '=') { /* keep as is */ }
    return out;
  }
  function previewHTML(f, issue, k) {
    const text = f.lastText || '';
    const { s, e, pre, post } = contextBounds(f, issue);
    const rep = issue.replacements[k];
    const del = text.slice(issue.fixStart, issue.fixEnd);
    let body;
    if (del.length > 30 || rep.length > 30) {
      const parts = wordDiff(del, rep);
      const changes = parts.filter((x) => x[0] !== '=' && x[1].trim()).length;
      if (changes <= 2) {
        body = parts.map(([t, x]) => (t === '=' ? esc(x) : t === '-' ? (x.trim() ? `<del>${esc(x)}</del>` : esc(x)) : (x.trim() ? `<ins>${esc(x)}</ins>` : esc(x)))).join('');
      } else {
        // a reordered sentence: show the new version, new words highlighted, then the original struck through
        const fresh = parts.filter((x) => x[0] !== '-').map(([t, x]) => (t === '+' && x.trim() ? `<ins>${esc(x)}</ins>` : esc(x))).join('');
        const pre0 = esc(text.slice(s, issue.fixStart)), post0 = esc(text.slice(issue.fixEnd, e));
        return `<span class="new">${(pre ? '…' : '') + pre0 + fresh + post0 + (post ? '…' : '')}</span><span class="old">${esc(text.slice(s, e))}</span>`;
      }
    } else {
      // show only the changed part as del/ins by trimming a common prefix/suffix
      let p = 0; while (p < del.length && p < rep.length && del[p] === rep[p]) p++;
      let q = 0; while (q < del.length - p && q < rep.length - p && del[del.length - 1 - q] === rep[rep.length - 1 - q]) q++;
      while (p > 0 && /\w/.test(del[p - 1]) && (/\w/.test(del[p] || '') || /\w/.test(rep[p] || ''))) p--;
      while (q > 0 && /\w/.test(del[del.length - q]) && (/\w/.test(del[del.length - q - 1] || '') || /\w/.test(rep[rep.length - q - 1] || ''))) q--;
      const d = del.slice(p, del.length - q), ins = rep.slice(p, rep.length - q);
      body = esc(del.slice(0, p)) + (d ? `<del>${esc(d)}</del>` : '') + (ins ? `<ins>${esc(ins)}</ins>` : '') + esc(del.slice(del.length - q));
    }
    return (pre ? '…' : '') + esc(text.slice(s, issue.fixStart)) + body + esc(text.slice(issue.fixEnd, e)) + (post ? '…' : '');
  }
  function contextHTML(f, issue) {
    const { s, e, pre, post } = contextBounds(f, issue);
    const t = f.lastText || '';
    return (pre ? '…' : '') + esc(t.slice(s, issue.start)) + `<mark>${esc(t.slice(issue.start, issue.end))}</mark>` + esc(t.slice(issue.end, e)) + (post ? '…' : '');
  }

  function applyFix(f, issue, k) {
    if (!f || !fields.has(f.el)) return;
    const text = f.adapter.getText();
    if (text.slice(issue.fixStart, issue.fixEnd) !== issue.original) { hideCard(); runCheck(f, true); return; }
    hideCard(true);
    f.adapter.replace(issue.fixStart, issue.fixEnd, issue.replacements[k]);
    f.issues = f.issues.filter((i) => i.id !== issue.id);
    onInput(f);
    runCheck(f, true);
  }
  function fixAll(f) {
    f = f || active;
    if (!f) return;
    const todo = f.issues.filter((i) => i.replacements.length).sort((a, b) => b.fixStart - a.fixStart);
    let floor = Infinity;
    for (const i of todo) {
      if (Math.max(i.fixEnd, i.end) > floor) continue;
      if (f.adapter.getText().slice(i.fixStart, i.fixEnd) !== i.original) continue;
      f.adapter.replace(i.fixStart, i.fixEnd, i.replacements[0]);
      floor = Math.min(i.fixStart, i.start);
    }
    runCheck(f, true);
  }

  // ---------------- panel ----------------
  badge.addEventListener('click', () => { panelOpen = !panelOpen; panel.hidden = !panelOpen; if (panelOpen) renderPanel(); });
  const DOMAINS = { general: 'General', academic: 'Academic', business: 'Business', casual: 'Casual', creative: 'Creative' };
  const TONES = { neutral: 'Neutral', formal: 'Formal', friendly: 'Friendly', persuasive: 'Persuasive' };
  const DIALECTS = { auto: 'Match document', us: 'American', uk: 'British' };
  const opt = (map, cur) => Object.keys(map).map((k) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${map[k]}</option>`).join('');
  function renderPanel() {
    const f = active;
    if (!f) { panel.hidden = true; panelOpen = false; return; }
    const issues = f.issues;
    const counts = {};
    issues.forEach((i) => (counts[i.category] = (counts[i.category] || 0) + 1));
    const fixable = issues.filter((i) => i.replacements.length).length;
    const st = f.stats || {};
    const score = st.fleschReadingEase || 0;
    const listScroll = panel.querySelector('.list') ? panel.querySelector('.list').scrollTop : 0;
    panel.innerHTML = `
      <div class="ph"><b>Proofmark</b><span class="n">${issues.length ? issues.length + ' suggestion' + (issues.length > 1 ? 's' : '') : 'All clear'}</span><button class="x" data-act="close">×</button></div>
      <div class="goals">
        <label>Audience<select data-set="domain">${opt(DOMAINS, settings.domain)}</select></label>
        <label>Tone<select data-set="tone">${opt(TONES, settings.tone)}</select></label>
        <label>Spelling<select data-set="dialect">${opt(DIALECTS, settings.dialect)}</select></label>
      </div>
      <div class="cats">${Object.keys(CATS).map((c) => `<div class="cat-row ${settings.categories[c] === false ? 'off' : ''}"><span class="dot" style="background:${CATS[c].color}"></span>${esc(CATS[c].label)}<b>${counts[c] || 0}</b></div>`).join('')}</div>
      <div class="stats">
        <div><small>Readability</small><b>${score}</b><em>${esc(st.readabilityLabel || '—')}</em><div class="bar"><i style="width:${score}%"></i></div></div>
        <div><small>Grade level</small><b>${st.gradeLevel != null ? st.gradeLevel : '—'}</b><em>${st.avgSentenceLength || 0} words / sentence</em></div>
        <div><small>Words</small><b>${st.words || 0}</b><em>${Math.max(1, Math.round((st.readingTimeSec || 0) / 60))} min read</em></div>
        <div><small>Sounds</small><b class="tone">${esc(st.tone || '—')}</b></div>
      </div>
      <div class="list">${issues.map((i, n) => `<button class="item" data-act="item" data-n="${n}"><span class="dot" style="background:${(CATS[i.category] || CATS.grammar).color}"></span><span class="it"><b>${esc(i.title)}</b><span>${i.replacements.length ? `<s>${esc(trunc(i.original))}</s> → <u>${esc(trunc(i.replacements[0]) || 'remove')}</u>` : esc(trunc(i.underlined, 50))}</span></span></button>`).join('') || '<div class="empty">No issues found. Nice writing!</div>'}</div>
      ${fixable > 1 ? `<button class="fixall" data-act="fixall">Fix all ${fixable} automatically</button>` : ''}`;
    const l = panel.querySelector('.list'); if (l) l.scrollTop = listScroll;
    const vp = f.adapter.viewport();
    const pw = Math.min(330, innerWidth - 16);
    panel.style.width = pw + 'px';
    const ph = Math.min(panel.offsetHeight || 460, innerHeight - 16);
    let left = Math.min(Math.max(8, vp.right - pw), innerWidth - pw - 8);
    let top = vp.bottom + 8;
    if (top + ph > innerHeight - 8) top = Math.max(8, vp.top - ph - 8);
    if (top < 8 || (top < vp.bottom && top + ph > vp.top)) { top = 8; left = innerWidth - pw - 8; }
    panel.style.left = left + 'px'; panel.style.top = top + 'px';
  }
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || !active) return;
    const act = b.dataset.act;
    if (act === 'close') { panelOpen = false; panel.hidden = true; }
    else if (act === 'fixall') fixAll(active);
    else if (act === 'item') {
      const f = active, i = f.issues[+b.dataset.n];
      if (!i) return;
      const r = rendered.find((x) => x.issue.id === i.id);
      if (r && r.rects.length) showCard(f, i, r.rects);
      else if (i.replacements.length) applyFix(f, i, 0);
      else scrollToIssue(f, i);
    }
  });
  function scrollToIssue(f, i) {
    const rects = f.adapter.rectsFor([[i.start, i.end]])[0];
    if (!rects || !rects.length) f.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  panel.addEventListener('mouseover', (e) => {
    const b = e.target.closest('.item');
    const i = b && active ? active.issues[+b.dataset.n] : null;
    if ((i && i.id) !== (hovered && hovered.id)) { hovered = i; scheduleRender(); }
  });
  panel.addEventListener('change', (e) => {
    const k = e.target.dataset.set;
    if (k) { saveSettings({ [k]: e.target.value }); checkAll(true); }
  });

  // ---------------- events ----------------
  document.addEventListener('focusin', (e) => {
    const t = (e.composedPath && e.composedPath()[0]) || e.target;
    if (t === host || (t.getRootNode && t.getRootNode() === shadow)) return;
    let f = fieldFor(t);
    if (!f) {
      const el = editableFrom(t);
      if (el && !siteDisabled()) { f = addField(el); mountHost(); runCheck(f, true); }
    }
    if (f && active !== f) { active = f; if (panelOpen) renderPanel(); scheduleRender(); }
  }, true);
  document.addEventListener('input', (e) => {
    const t = (e.composedPath && e.composedPath()[0]) || e.target;
    const f = fieldFor(t);
    if (f) onInput(f);
  }, true);
  window.addEventListener('scroll', scheduleRender, { passive: true, capture: true });
  window.addEventListener('resize', scheduleRender, { passive: true });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { hideCard(); if (panelOpen) { panelOpen = false; panel.hidden = true; } } }, true);
  document.addEventListener('mousedown', (e) => {
    const path = e.composedPath ? e.composedPath() : [];
    if (panelOpen && !path.includes(host)) { panelOpen = false; panel.hidden = true; }
  }, true);
  // new fields (single-page apps, comment boxes that appear later)
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'attributes' || [...m.addedNodes].some((n) => n.nodeType === 1 && n !== host) || [...m.removedNodes].some((n) => n.nodeType === 1)) { scheduleScan(); return; }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['contenteditable', 'hidden', 'style', 'class'] });
  }
  // catch programmatic changes (frameworks setting value, pasted rich text) and layout shifts
  setInterval(() => {
    if (document.hidden || siteDisabled()) return;
    let changed = false;
    for (const f of Array.from(fields.values())) {
      if (!f.el.isConnected) { removeField(f); continue; }
      if (f.lastText === null) continue;
      if (f.adapter.getText() !== f.lastText) { onInput(f); changed = true; }
    }
    if (!changed) scheduleRender();
  }, 1200);

  loadSettings(() => {
    if (siteDisabled()) return;
    scan();
    const a = document.activeElement;
    const f = a && fieldFor(a);
    if (f) active = f;
  });

  // test hook for the demo page
  window.__proofmark = {
    get issues() { return active ? active.issues : []; },
    get stats() { return active ? active.stats : null; },
    get fields() { return Array.from(fields.values()).map((f) => ({ el: f.el, issues: f.issues })); },
    applyFix: (i, k) => applyFix(active, i, k || 0), fixAll: () => fixAll(active),
    settings: () => settings, setSettings: (p) => { saveSettings(p); checkAll(true); }
  };

  // ---------------- utils & styles ----------------
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function cap(s) { return s[0].toUpperCase() + s.slice(1); }
  function trunc(s, n = 28) { s = String(s || '').replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  var CHECK_SVG = '<svg viewBox="0 0 16 16" width="60%" height="60%"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function CSS() {
    return `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .layer { position: fixed; inset: 0; pointer-events: none; }
    .ul { position: fixed; height: 2px; border-radius: 2px; background: var(--c); opacity: .9; pointer-events: none; }
    .ul.advice { background: repeating-linear-gradient(90deg, var(--c) 0 4px, transparent 4px 7px); opacity: .7; }
    .hl { position: fixed; border-radius: 3px; pointer-events: none; }
    .mirror { position: fixed; visibility: hidden; overflow: hidden; pointer-events: none; box-sizing: content-box; border: 0; margin: 0; }
    .card, .panel, .badge { font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1c2024; }
    .card { position: fixed; background: #fff; border-radius: 12px; box-shadow: 0 12px 32px rgba(16,24,40,.18), 0 2px 6px rgba(16,24,40,.08); border: 1px solid #e4e6eb; padding: 12px 14px 10px; pointer-events: auto; animation: pop .12s ease-out; }
    @keyframes pop { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
    .head { display: flex; align-items: center; gap: 7px; font-size: 11.5px; color: #60646c; text-transform: uppercase; letter-spacing: .04em; font-weight: 600; }
    .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
    .x { margin-left: auto; border: 0; background: none; font-size: 18px; line-height: 1; color: #8b8d98; cursor: pointer; padding: 0 2px; }
    .x:hover { color: #1c2024; }
    .title { font-weight: 650; font-size: 15px; margin: 6px 0 8px; }
    .preview { display: block; width: 100%; text-align: left; font: inherit; color: #1c2024; background: #f7f8fa; border: 1px solid #e4e6eb; border-radius: 8px; padding: 8px 10px; cursor: pointer; transition: border-color .1s, background .1s; }
    .preview:hover { border-color: #30a46c; background: #f0faf4; }
    .preview.static { cursor: default; }
    .preview.rewrite { line-height: 1.55; }
    .preview .new { display: block; }
    .preview .old { display: block; margin-top: 6px; padding-top: 6px; border-top: 1px dashed #d9dbe0; font-size: 12.5px; color: #8b8d98; text-decoration: line-through; }
    .preview.static:hover { border-color: #e4e6eb; background: #f7f8fa; }
    del { color: #ce2c31; text-decoration: line-through; text-decoration-thickness: 1.5px; background: #fff0f0; border-radius: 3px; padding: 0 1px; }
    ins { color: #18794e; text-decoration: none; background: #dff3e7; border-radius: 3px; padding: 0 2px; font-weight: 600; }
    mark { background: #fff0f0; color: #ce2c31; border-bottom: 2px solid #e5484d; padding: 0 1px; }
    .alts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; font-size: 12px; color: #60646c; }
    .alt { font: inherit; font-size: 13px; border: 1px solid #cfe9da; background: #fff; color: #18794e; border-radius: 999px; padding: 2px 10px; cursor: pointer; }
    .alt:hover { background: #dff3e7; }
    .hint { font-size: 11.5px; color: #8b8d98; margin-top: 5px; }
    .msg { font-size: 13px; color: #3a3f47; margin-top: 8px; }
    .actions { display: flex; align-items: center; gap: 6px; margin-top: 10px; border-top: 1px solid #eef0f3; padding-top: 8px; }
    .actions button { font: inherit; font-size: 12.5px; border: 0; background: none; color: #60646c; cursor: pointer; padding: 3px 6px; border-radius: 6px; }
    .actions button:hover { background: #f0f1f4; color: #1c2024; }
    .src { margin-left: auto; font-size: 11px; color: #8b8d98; }
    .badge { position: fixed; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer; pointer-events: auto; font-weight: 700; color: #fff; padding: 0; box-shadow: 0 2px 6px rgba(0,0,0,.2); transition: transform .1s; }
    .badge:hover { transform: scale(1.08); }
    .badge.has { background: #e5484d; }
    .badge.ok { background: #30a46c; }
    .panel { position: fixed; max-height: calc(100vh - 16px); overflow: auto; background: #fff; border-radius: 14px; border: 1px solid #e4e6eb; box-shadow: 0 16px 40px rgba(16,24,40,.2); padding: 12px; pointer-events: auto; }
    .ph { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .ph .n { font-size: 12.5px; color: #60646c; }
    .cats { display: grid; gap: 3px; margin-bottom: 10px; }
    .cat-row { display: flex; align-items: center; gap: 8px; font-size: 13px; }
    .cat-row b { margin-left: auto; font-variant-numeric: tabular-nums; }
    .cat-row.off { opacity: .4; }
    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 10px; }
    .stats > div { background: #f7f8fa; border-radius: 8px; padding: 6px 8px; display: flex; flex-direction: column; }
    .stats small { font-size: 11px; color: #60646c; text-transform: uppercase; letter-spacing: .04em; }
    .stats b { font-size: 18px; }
    .stats b.tone { font-size: 13px; }
    .stats em { font-style: normal; font-size: 11.5px; color: #60646c; }
    .bar { height: 4px; background: #e4e6eb; border-radius: 4px; margin-top: 4px; overflow: hidden; }
    .bar i { display: block; height: 100%; background: linear-gradient(90deg, #e5484d, #f5d90a 50%, #30a46c); }
    .goals { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; }
    .goals label { display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: #60646c; text-transform: uppercase; letter-spacing: .04em; }
    .goals select { font: inherit; font-size: 12.5px; text-transform: none; letter-spacing: 0; padding: 3px 4px; border-radius: 6px; border: 1px solid #d9dbe0; color: #1c2024; background: #fff; min-width: 0; }
    .list { display: grid; gap: 4px; max-height: 260px; overflow: auto; }
    .item { display: flex; gap: 8px; align-items: flex-start; text-align: left; font: inherit; border: 1px solid #eef0f3; background: #fff; border-radius: 8px; padding: 6px 8px; cursor: pointer; }
    .item:hover { border-color: #c7cbd1; background: #fafbfc; }
    .item .dot { margin-top: 6px; }
    .it { display: flex; flex-direction: column; font-size: 12.5px; color: #60646c; min-width: 0; }
    .it b { color: #1c2024; font-size: 13px; }
    .it s { color: #ce2c31; }
    .it u { color: #18794e; text-decoration: none; font-weight: 600; }
    .empty { font-size: 13px; color: #18794e; padding: 8px; text-align: center; }
    .fixall { width: 100%; margin-top: 8px; font: inherit; font-weight: 600; font-size: 13px; border: 0; border-radius: 8px; padding: 8px; background: #30a46c; color: #fff; cursor: pointer; }
    .fixall:hover { background: #2b9a66; }
    @media (prefers-color-scheme: dark) {
      .card, .panel { background: #1f2124; border-color: #34373c; color: #edeef0; }
      .title, .it b, .preview { color: #edeef0; }
      .preview, .stats > div { background: #2a2d31; border-color: #3a3d42; }
      .preview:hover { background: #1e3a2c; }
      .msg { color: #c9ccd1; }
      .item { background: #1f2124; border-color: #34373c; }
      .actions { border-color: #34373c; }
      del { background: #3b1a1c; color: #ff8589; } ins { background: #163625; color: #6be09f; } mark { background: #3b1a1c; color: #ff8589; }
      .alt { background: #1f2124; border-color: #245c3e; color: #6be09f; }
      .goals select { background: #2a2d31; color: #edeef0; border-color: #3a3d42; }
    }`;
  }
})();
