/** Pure helpers that build the hover-card preview HTML. */
import type { Suggestion } from '../shared/checks/types';

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}

export function trunc(s: string, n = 28): string {
  const t = s.replace(/\s+/g, ' ');
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

export type DiffOp = readonly ['=' | '-' | '+', string];

/** Word-level LCS diff. */
export function wordDiff(a: string, b: string): DiffOp[] {
  const tok = (s: string): string[] => s.match(/\s+|[\w'’-]+|[^\s\w]/g) ?? [];
  const A = tok(a), B = tok(b);
  if (A.length * B.length > 40000) return [['-', a], ['+', b]];
  const n = A.length, m = B.length;
  const L: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  const at = (i: number, j: number): number => L[i]?.[j] ?? 0;
  for (let i = n - 1; i >= 0; i--) {
    const row = L[i];
    if (!row) continue;
    for (let j = m - 1; j >= 0; j--) row[j] = A[i] === B[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
  }
  const out: Array<['=' | '-' | '+', string]> = [];
  const push = (t: '=' | '-' | '+', s: string): void => {
    const last = out[out.length - 1];
    if (last && last[0] === t) last[1] += s; else out.push([t, s]);
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    const ai = A[i] ?? '', bj = B[j] ?? '';
    if (ai === bj) { push('=', ai); i++; j++; }
    else if (at(i + 1, j) >= at(i, j + 1)) { push('-', ai); i++; }
    else { push('+', bj); j++; }
  }
  while (i < n) push('-', A[i++] ?? '');
  while (j < m) push('+', B[j++] ?? '');
  return out;
}

interface Bounds { s: number; e: number; pre: boolean; post: boolean }

export function contextBounds(text: string, sg: Suggestion): Bounds {
  const a = Math.min(sg.start, sg.fixStart), b = Math.max(sg.end, sg.fixEnd);
  if (sg.contextStart !== undefined && sg.contextEnd !== undefined && sg.contextEnd - sg.contextStart < 600) {
    return { s: Math.min(sg.contextStart, a), e: Math.max(sg.contextEnd, b), pre: false, post: false };
  }
  let s = Math.max(0, a - 38), e = Math.min(text.length, b + 38);
  const lineStart = text.lastIndexOf('\n', a - 1) + 1, lineEnd = text.indexOf('\n', b);
  s = Math.max(s, lineStart);
  if (lineEnd !== -1) e = Math.min(e, lineEnd);
  if (s > lineStart) { const sp = text.indexOf(' ', s); if (sp !== -1 && sp < a) s = sp + 1; }
  const more = lineEnd === -1 ? e < text.length : e < lineEnd;
  if (more) { const sp = text.lastIndexOf(' ', e); if (sp > b) e = sp; }
  return { s, e, pre: s > lineStart, post: lineEnd === -1 ? e < text.length : e < lineEnd };
}

const mark = (t: string, x: string): string => (!x.trim() ? esc(x) : t === '-' ? `<del>${esc(x)}</del>` : t === '+' ? `<ins>${esc(x)}</ins>` : esc(x));

/** Preview of applying replacement `k`. Returns { html, rewrite } where rewrite marks a reordered sentence. */
export function previewHTML(text: string, sg: Suggestion, k: number): { html: string; rewrite: boolean } {
  const { s, e, pre, post } = contextBounds(text, sg);
  const rep = sg.replacements[k] ?? '';
  const del = text.slice(sg.fixStart, sg.fixEnd);
  const before = (pre ? '…' : '') + esc(text.slice(s, sg.fixStart));
  const after = esc(text.slice(sg.fixEnd, e)) + (post ? '…' : '');
  if (del.length > 30 || rep.length > 30) {
    const parts = wordDiff(del, rep);
    const changes = parts.filter(([t, x]) => t !== '=' && x.trim()).length;
    if (changes <= 2) return { html: before + parts.map(([t, x]) => mark(t, x)).join('') + after, rewrite: false };
    const fresh = parts.filter(([t]) => t !== '-').map(([t, x]) => (t === '+' ? mark('+', x) : esc(x))).join('');
    return { html: `<span class="new">${before}${fresh}${after}</span><span class="old">${esc(text.slice(s, e))}</span>`, rewrite: true };
  }
  let p = 0;
  while (p < del.length && p < rep.length && del[p] === rep[p]) p++;
  let q = 0;
  while (q < del.length - p && q < rep.length - p && del[del.length - 1 - q] === rep[rep.length - 1 - q]) q++;
  const w = (c: string | undefined): boolean => c !== undefined && /[\w'’]/.test(c);
  while (p > 0 && w(del[p - 1]) && (w(del[p]) || w(rep[p]))) p--;
  while (q > 0 && w(del[del.length - q]) && (w(del[del.length - q - 1]) || w(rep[rep.length - q - 1]))) q--;
  const d = del.slice(p, del.length - q), ins = rep.slice(p, rep.length - q);
  const body = esc(del.slice(0, p)) + (d ? `<del>${esc(d)}</del>` : '') + (ins ? `<ins>${esc(ins)}</ins>` : '') + esc(del.slice(del.length - q));
  return { html: before + body + after, rewrite: false };
}

export function contextHTML(text: string, sg: Suggestion): string {
  const { s, e, pre, post } = contextBounds(text, sg);
  return (pre ? '…' : '') + esc(text.slice(s, sg.start)) + `<mark>${esc(text.slice(sg.start, sg.end))}</mark>` + esc(text.slice(sg.end, e)) + (post ? '…' : '');
}

/** Shift suggestions after an edit so underlines stay put while a re-check is pending (spec §5.2). */
export function rebase(list: readonly Suggestion[], before: string, after: string): Suggestion[] {
  let p = 0;
  while (p < before.length && p < after.length && before[p] === after[p]) p++;
  let s = 0;
  while (s < before.length - p && s < after.length - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
  const editEnd = before.length - s, delta = after.length - before.length;
  return list
    .filter((i) => Math.max(i.end, i.fixEnd) <= p || Math.min(i.start, i.fixStart) >= editEnd)
    .map((i) => {
      if (i.start < p) return i;
      const o: Suggestion = { ...i, start: i.start + delta, end: i.end + delta, fixStart: i.fixStart + delta, fixEnd: i.fixEnd + delta };
      if (i.contextStart !== undefined && i.contextEnd !== undefined) { o.contextStart = i.contextStart + delta; o.contextEnd = i.contextEnd + delta; }
      return o;
    });
}
