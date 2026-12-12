/* Proofmark editor page: a Word-like page for checking whole documents. content.js does the checking. */
(function () {
  const doc = document.getElementById('doc');
  const title = document.getElementById('title');
  const KEY = 'proofmark-editor-draft';
  const SAMPLE = [
    'The proposal was approved by the committee last week. Me and Sarah is going to start the project on Monday.',
    "There are many people who believe that the new system will reduce costs. In order to make a decision, we need to conduct an analysis of the data. The results was very good and the team were happy with it.",
    'Walking into the office, the new layout surprised everyone. I look forward to hear from you.'
  ];

  const paragraphs = () => {
    const out = [];
    for (const n of doc.childNodes) {
      if (n.nodeType === 3) { if (n.data.trim()) out.push(n.data); continue; }
      if (n.nodeType !== 1) continue;
      out.push(n.innerText.replace(/\n$/, ''));
    }
    return out.length ? out : [doc.innerText];
  };
  const plain = () => paragraphs().join('\n\n');
  function setParagraphs(list) {
    doc.replaceChildren(...list.map((t) => { const p = document.createElement('p'); p.textContent = t; if (!t) p.appendChild(document.createElement('br')); return p; }));
    changed();
  }

  // paste as plain text, one paragraph per line, so the document stays clean
  doc.addEventListener('paste', (e) => {
    const t = e.clipboardData && e.clipboardData.getData('text/plain');
    if (t == null) return;
    e.preventDefault();
    document.execCommand('insertText', false, t.replace(/\r\n?/g, '\n'));
  });

  let saveTimer = 0;
  function changed() {
    const words = (doc.innerText.match(/[A-Za-z0-9’']+/g) || []).length;
    document.getElementById('count').textContent = words + (words === 1 ? ' word' : ' words');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify({ title: title.value, paras: paragraphs() })); document.getElementById('saved').textContent = 'Saved on this computer'; } catch (_) {}
    }, 600);
  }
  doc.addEventListener('input', changed);
  title.addEventListener('input', changed);

  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2200); }
  function download(blob, ext) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (title.value.trim() || 'document').replace(/[\\/:*?"<>|]+/g, '-') + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  document.getElementById('new').addEventListener('click', () => {
    if (doc.innerText.trim() && !confirm('Start a new document? The current text will be cleared.')) return;
    title.value = 'Untitled document'; setParagraphs([]); doc.innerHTML = ''; doc.focus();
  });
  document.getElementById('file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const list = /\.docx$/i.test(f.name) ? await ProofmarkDocx.readDocx(await f.arrayBuffer()) : (await f.text()).replace(/\r\n?/g, '\n').split(/\n/);
      title.value = f.name.replace(/\.[^.]+$/, '');
      setParagraphs(list);
      toast('Opened ' + f.name);
    } catch (err) { toast('Could not open that file: ' + err.message); }
  });
  document.getElementById('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(plain()); toast('Copied the whole document'); } catch (_) { toast('Copy failed: select the text and press Ctrl/⌘+C'); }
  });
  document.getElementById('dlTxt').addEventListener('click', () => download(new Blob([plain()], { type: 'text/plain' }), '.txt'));
  document.getElementById('dlDocx').addEventListener('click', () => download(ProofmarkDocx.writeDocx(paragraphs()), '.docx'));

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
  if (saved && saved.paras && saved.paras.join('').trim()) { title.value = saved.title || title.value; setParagraphs(saved.paras); }
  else setParagraphs(SAMPLE);
})();
