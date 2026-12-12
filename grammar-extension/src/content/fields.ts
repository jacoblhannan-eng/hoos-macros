/** Editable-field discovery and adapters that map plain-text offsets to screen rectangles. */
import { isSensitiveField } from '../shared/privacy';

export interface Box { left: number; top: number; right: number; bottom: number; width: number; height: number }

export interface FieldAdapter {
  readonly el: HTMLElement;
  readonly kind: 'text' | 'editable';
  readonly multiline: boolean;
  getText(): string;
  /** visible content box of the field, viewport coordinates */
  viewport(): Box;
  rectsFor(ranges: ReadonlyArray<readonly [number, number]>): Box[][];
  replace(start: number, end: number, text: string): void;
}

const SKIP_EDITORS = '.CodeMirror, .cm-editor, .monaco-editor, .ace_editor, [data-gramm="false"], [data-proofmark="off"], [data-enable-grammarly="false"]';
export const FIELD_SELECTOR = 'textarea, input:not([type]), input[type="text"], input[type="search"], [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';

/** Return the field root for an element, or null if it isn't a field we should check. */
export function editableFrom(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null;
  if (target.closest(SKIP_EDITORS)) return null;
  if (isSensitiveField(target)) return null;
  if (target instanceof HTMLTextAreaElement) return target.readOnly || target.disabled ? null : target;
  if (target instanceof HTMLInputElement) {
    const t = (target.getAttribute('type') ?? 'text').toLowerCase();
    return (t === 'text' || t === 'search') && !target.readOnly && !target.disabled ? target : null;
  }
  if (target.isContentEditable) {
    let root: HTMLElement = target;
    while (root.parentElement?.isContentEditable) root = root.parentElement;
    if (root.closest(SKIP_EDITORS) || isSensitiveField(root)) return null;
    return root;
  }
  return null;
}

export function isShown(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none';
}

/** Clip rectangles to the field's visible box and merge touching pieces on the same line. */
export function clip(rects: Iterable<DOMRect | Box>, vp: Box): Box[] {
  const out: Box[] = [];
  for (const r of rects) {
    if (r.width < 1 && r.height < 1) continue;
    const left = Math.max(r.left, vp.left), right = Math.min(r.right, vp.right);
    const top = Math.max(r.top, vp.top - 1), bottom = Math.min(r.bottom, vp.bottom + 1);
    if (right - left < 1 || bottom - top < 4) continue;
    out.push({ left, right, top, bottom, width: right - left, height: bottom - top });
  }
  out.sort((a, b) => a.top - b.top || a.left - b.left);
  const merged: Box[] = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.top - r.top) < 3 && r.left - last.right < 2) {
      last.right = Math.max(last.right, r.right); last.width = last.right - last.left;
      last.bottom = Math.max(last.bottom, r.bottom); last.height = last.bottom - last.top;
    } else merged.push({ ...r });
  }
  return merged;
}

const MIRROR_PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontStretch', 'fontKerning', 'fontFeatureSettings', 'letterSpacing', 'wordSpacing', 'lineHeight', 'textTransform', 'textIndent', 'textAlign', 'tabSize', 'direction', 'whiteSpace', 'overflowWrap', 'wordBreak', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const;

function execReplace(text: string): boolean {
  try { return text ? document.execCommand('insertText', false, text) : document.execCommand('delete'); } catch { return false; }
}

export function textFieldAdapter(el: HTMLTextAreaElement | HTMLInputElement, mirror: HTMLElement): FieldAdapter {
  const isInput = el instanceof HTMLInputElement;
  const viewport = (): Box => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
    const left = r.left + bl, top = r.top + bt;
    return { left, top, width: el.clientWidth, height: el.clientHeight, right: left + el.clientWidth, bottom: top + el.clientHeight };
  };
  return {
    el, kind: 'text', multiline: !isInput,
    getText: () => el.value,
    viewport,
    rectsFor(ranges) {
      const cs = getComputedStyle(el);
      const vp = viewport();
      const ms = mirror.style;
      for (const p of MIRROR_PROPS) ms[p] = cs[p];
      const pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight), pt = parseFloat(cs.paddingTop), pb = parseFloat(cs.paddingBottom);
      ms.left = `${vp.left}px`; ms.top = `${vp.top}px`;
      ms.width = `${Math.max(0, vp.width - pl - pr)}px`;
      ms.height = `${Math.max(0, vp.height - pt - pb)}px`;
      if (isInput) { ms.whiteSpace = 'pre'; ms.lineHeight = `${Math.max(0, vp.height - pt - pb)}px`; ms.overflowWrap = 'normal'; }
      const text = el.value;
      const want = (text + (text.endsWith('\n') ? ' ' : '')) || ' ';
      if (mirror.textContent !== want) mirror.textContent = want;
      mirror.scrollTop = el.scrollTop; mirror.scrollLeft = el.scrollLeft;
      const node = mirror.firstChild;
      if (!node) return ranges.map(() => []);
      const r = document.createRange();
      return ranges.map(([s, e]) => {
        try {
          r.setStart(node, Math.min(s, text.length)); r.setEnd(node, Math.min(e, text.length));
          return clip(Array.from(r.getClientRects()), vp);
        } catch { return []; }
      });
    },
    replace(start, end, text) {
      el.focus();
      el.setSelectionRange(start, end);
      const ok = execReplace(text);
      if (!ok || el.value.slice(start, start + text.length) !== text) {
        el.setRangeText(text, start, end, 'end');
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: text }));
      }
    }
  };
}

const BLOCKS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TR', 'TABLE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'DD', 'DT', 'FIGCAPTION']);

interface Segment { node: Text; start: number; len: number }

export function editableAdapter(root: HTMLElement): FieldAdapter {
  let model: { text: string; segs: Segment[] } = { text: '', segs: [] };
  // rebuild the text model only after the field's own DOM changes (narrowly scoped observer, spec §5.6)
  let dirty = true;
  const obs = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => { dirty = true; }) : null;
  obs?.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['contenteditable', 'hidden'] });
  function build(): { text: string; segs: Segment[] } {
    if (!dirty && obs) return model;
    let text = '';
    const segs: Segment[] = [];
    const walk = (n: Node): void => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c instanceof Text) { segs.push({ node: c, start: text.length, len: c.data.length }); text += c.data; }
        else if (c instanceof HTMLElement) {
          const tag = c.tagName;
          if (tag === 'BR') { text += '\n'; continue; }
          if (tag === 'SCRIPT' || tag === 'STYLE' || c.getAttribute('contenteditable') === 'false' || c.hidden) { text += ' '; continue; }
          const block = BLOCKS.has(tag);
          if (block && text && !text.endsWith('\n')) text += '\n';
          walk(c);
          if (block && text && !text.endsWith('\n')) text += '\n';
        }
      }
    };
    walk(root);
    model = { text, segs };
    dirty = false;
    return model;
  }
  /** binary search for the segment holding `off` */
  function segIndex(off: number): number {
    const segs = model.segs;
    let lo = 0, hi = segs.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const s = segs[mid];
      if (!s) break;
      if (s.start <= off) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }
  function locate(off: number, preferNext: boolean): { node: Text; offset: number } | null {
    const segs = model.segs;
    const k = segIndex(off);
    let s = segs[k];
    // offsets inside generated newlines belong to no text node
    if (!s || off > s.start + s.len) return null;
    if (preferNext && off === s.start + s.len) {
      const next = segs[k + 1];
      if (next && next.start === off) s = next;
    } else if (!preferNext && off === s.start && k > 0) {
      const prev = segs[k - 1];
      if (prev && prev.start + prev.len === off) s = prev;
    }
    return { node: s.node, offset: off - s.start };
  }
  function domRange(start: number, end: number): Range | null {
    const a = locate(start, true), b = locate(end, false);
    if (!a || !b) return null;
    const r = document.createRange();
    try { r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset); } catch { return null; }
    return r;
  }
  const viewport = (): Box => {
    const r = root.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
  };
  return {
    el: root, kind: 'editable', multiline: true,
    getText: () => build().text,
    viewport,
    rectsFor(ranges) {
      build();
      const vp = viewport();
      const visible = Math.max(vp.top, 0) < Math.min(vp.bottom, innerHeight);
      if (!visible) return ranges.map(() => []);
      // skip ranges whose block is off-screen: cheap rect reads, no range geometry
      const onScreen = new Map<Element, boolean>();
      const top = Math.max(vp.top, 0), bottom = Math.min(vp.bottom, innerHeight);
      const blockOf = (n: Node): Element | null => {
        let e = n.parentElement;
        while (e && e !== root && !BLOCKS.has(e.tagName)) e = e.parentElement;
        return e;
      };
      return ranges.map(([s, e]) => {
        const k = segIndex(s);
        const seg = model.segs[k];
        const block = seg ? blockOf(seg.node) : null;
        if (block && block !== root) {
          let vis = onScreen.get(block);
          if (vis === undefined) { const b = block.getBoundingClientRect(); vis = b.bottom >= top && b.top <= bottom; onScreen.set(block, vis); }
          // a range can start in an off-screen block and end in a visible one; only skip short ranges
          if (!vis && e - s < 400) return [];
        }
        const r = domRange(s, e);
        return r ? clip(Array.from(r.getClientRects()), vp) : [];
      });
    },
    replace(start, end, text) {
      build();
      const r = domRange(start, end);
      if (!r) return;
      root.focus();
      const sel = window.getSelection();
      if (!sel) return;
      sel.removeAllRanges(); sel.addRange(r);
      if (!execReplace(text)) {
        r.deleteContents();
        if (text) r.insertNode(document.createTextNode(text));
        root.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: text }));
      }
      dirty = true;
    }
  };
}
