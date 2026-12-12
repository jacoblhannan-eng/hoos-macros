/** Proofmark editor page: a Word-like page for whole documents. The content script does the checking. */
import { readDocx, writeDocx } from './docx';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
};
const doc = $<HTMLElement>('doc');
const title = $<HTMLInputElement>('title');
const KEY = 'proofmark-editor-draft';
const SAMPLE = [
  'The proposal was approved by the committee last week. Me and Sarah is going to start the project on Monday.',
  'There are many people who believe that the new system will reduce costs. In order to make a decision, we need to conduct an analysis of the data. The results was very good and the team were happy with it.',
  'Walking into the office, the new layout surprised everyone. I look forward to hear from you.'
];

function paragraphs(): string[] {
  const out: string[] = [];
  for (const n of Array.from(doc.childNodes)) {
    if (n instanceof Text) { if (n.data.trim()) out.push(n.data); continue; }
    if (n instanceof HTMLElement) out.push(n.innerText.replace(/\n$/, ''));
  }
  return out.length ? out : [doc.innerText];
}
const plain = (): string => paragraphs().join('\n\n');

function setParagraphs(list: readonly string[]): void {
  doc.replaceChildren(...list.map((t) => {
    const p = document.createElement('p');
    p.textContent = t;
    if (!t) p.appendChild(document.createElement('br'));
    return p;
  }));
  changed();
}

// paste as plain text so the document stays clean
doc.addEventListener('paste', (e) => {
  const t = e.clipboardData?.getData('text/plain');
  if (t === undefined) return;
  e.preventDefault();
  document.execCommand('insertText', false, t.replace(/\r\n?/g, '\n'));
});

let saveTimer = 0;
function changed(): void {
  const words = (doc.innerText.match(/[A-Za-z0-9’']+/g) ?? []).length;
  $('count').textContent = `${words} word${words === 1 ? '' : 's'}`;
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ title: title.value, paras: paragraphs() }));
      $('saved').textContent = 'Saved on this computer';
    } catch { /* storage full or blocked */ }
  }, 600);
}
doc.addEventListener('input', changed);
title.addEventListener('input', changed);

let toastTimer = 0;
function toast(msg: string): void {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { t.hidden = true; }, 2200);
}
function download(blob: Blob, ext: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (title.value.trim() || 'document').replace(/[\\/:*?"<>|]+/g, '-') + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

$('new').addEventListener('click', () => {
  if (doc.innerText.trim() && !confirm('Start a new document? The current text will be cleared.')) return;
  title.value = 'Untitled document';
  doc.replaceChildren();
  changed();
  doc.focus();
});
$<HTMLInputElement>('file').addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  void (async () => {
    try {
      const list = /\.docx$/i.test(f.name) ? await readDocx(await f.arrayBuffer()) : (await f.text()).replace(/\r\n?/g, '\n').split('\n');
      title.value = f.name.replace(/\.[^.]+$/, '');
      setParagraphs(list);
      toast(`Opened ${f.name}`);
    } catch (err) { toast(`Could not open that file: ${err instanceof Error ? err.message : String(err)}`); }
  })();
});
$('copy').addEventListener('click', () => {
  navigator.clipboard.writeText(plain()).then(() => toast('Copied the whole document'), () => toast('Copy failed: select the text and press Ctrl/⌘+C'));
});
$('dlTxt').addEventListener('click', () => download(new Blob([plain()], { type: 'text/plain' }), '.txt'));
$('dlDocx').addEventListener('click', () => download(writeDocx(paragraphs()), '.docx'));

interface Draft { title?: string; paras?: string[] }
let saved: Draft | null = null;
try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Draft | null; } catch { saved = null; }
if (saved?.paras?.join('').trim()) { title.value = saved.title ?? title.value; setParagraphs(saved.paras); }
else setParagraphs(SAMPLE);
