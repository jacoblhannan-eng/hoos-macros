import { describe, expect, it } from 'vitest';
import { esc, previewHTML, rebase, wordDiff } from '../../src/content/preview';
import type { Suggestion } from '../../src/shared/checks/types';
import { fnv1a, paragraphAt } from '../../src/shared/text-model/hash';
import { median } from '../../src/content/perf';

const sg = (over: Partial<Suggestion>): Suggestion => ({
  id: 'x', checkId: 'SVA', category: 'correctness', tier: 0, start: 0, end: 0, fixStart: 0, fixEnd: 0,
  original: '', replacements: [], title: '', explanation: '', confidence: 1, paragraphHash: '', ...over
});

describe('preview', () => {
  it('escapes HTML', () => { expect(esc('<b>"x" & \'y\'</b>')).toBe('&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;'); });
  it('diffs words', () => {
    expect(wordDiff('the cat sat', 'the dog sat')).toEqual([['=', 'the '], ['-', 'cat'], ['+', 'dog'], ['=', ' sat']]);
  });
  it('shows a small change inline', () => {
    const text = 'He don\'t like it.';
    const r = previewHTML(text, sg({ start: 3, end: 8, fixStart: 3, fixEnd: 8, original: "don't", replacements: ["doesn't"] }), 0);
    expect(r.rewrite).toBe(false);
    expect(r.html).toContain('<del>don&#39;t</del><ins>doesn&#39;t</ins>');
  });
  it('shows a reordered sentence as a rewrite', () => {
    const text = 'The report was written by the intern.';
    const r = previewHTML(text, sg({ start: 11, end: 22, fixStart: 0, fixEnd: 36, original: text.slice(0, 36), replacements: ['The intern wrote the report'], contextStart: 0, contextEnd: 37 }), 0);
    expect(r.rewrite).toBe(true);
    expect(r.html).toContain('<span class="old">The report was written by the intern.</span>');
  });
});

describe('rebase', () => {
  const list = [sg({ id: 'a', start: 0, end: 2, fixStart: 0, fixEnd: 2 }), sg({ id: 'b', start: 10, end: 14, fixStart: 10, fixEnd: 14 })];
  it('shifts suggestions after an insertion', () => {
    const r = rebase(list, 'ab cdefgh ijkl', 'ab cdXXefgh ijkl');
    expect(r.map((s) => [s.id, s.start, s.end])).toEqual([['a', 0, 2], ['b', 12, 16]]);
  });
  it('drops suggestions the edit touches', () => {
    expect(rebase(list, 'ab cdefgh ijkl', 'aZ cdefgh ijkl').map((s) => s.id)).toEqual(['b']);
  });
});

describe('hash & helpers', () => {
  it('fnv1a is stable', () => {
    expect(fnv1a('hello')).toBe('4f9f2cab');
    expect(fnv1a('hello')).not.toBe(fnv1a('hellp'));
  });
  it('finds paragraphs', () => {
    const t = 'one\ntwo three\nfour';
    expect(paragraphAt(t, 6)).toEqual({ start: 4, end: 13 });
    expect(paragraphAt(t, 0)).toEqual({ start: 0, end: 3 });
  });
  it('median', () => { expect(median([3, 1, 2])).toBe(2); expect(median([4, 1, 2, 3])).toBe(2.5); expect(median([])).toBe(0); });
});
