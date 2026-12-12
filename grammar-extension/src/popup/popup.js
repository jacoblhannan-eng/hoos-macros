const DEFAULTS = {
  enabled: true, tone: 'neutral', disabledSites: [], useLanguageTool: false, colorByCategory: false,
  dictionary: [], categories: { grammar: true, syntax: true, punctuation: true, spelling: true, style: true }
};
const DESCRIPTIONS = {
  grammar: 'Parts of speech, verb tenses, agreement, pronouns, determiners',
  syntax: 'Clauses, fragments, comma splices, modifiers, flow',
  punctuation: 'Commas, apostrophes, quotes & speech, capitalization',
  spelling: 'Typos, confused words, synonyms, antonyms, repetition',
  style: 'Readability, conciseness, passive voice, tone'
};
const $ = (s) => document.querySelector(s);
let s = DEFAULTS;
let host = '';

chrome.storage.sync.get(DEFAULTS, (stored) => {
  s = Object.assign({}, DEFAULTS, stored, { categories: Object.assign({}, DEFAULTS.categories, stored.categories) });
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    try { const u = new URL(tabs[0].url); host = /^https?:$/.test(u.protocol) ? u.hostname : ''; } catch (_) { host = ''; }
    render();
  });
});

function save(patch) { Object.assign(s, patch); chrome.storage.sync.set(patch); render(); }

function render() {
  $('#enabled').checked = s.enabled;
  document.body.classList.toggle('off', !s.enabled);
  $('#host').textContent = host || 'this page';
  $('#site').checked = !s.disabledSites.includes(host);
  $('#site').disabled = !host;
  document.querySelectorAll('#tones button').forEach((b) => b.classList.toggle('on', b.dataset.tone === s.tone));
  const C = globalThis.GrammarEngine.CATEGORIES;
  $('#cats').innerHTML = Object.keys(C).map((c) => `
    <label class="row cat"><span><i style="background:${C[c].color}"></i><b>${C[c].label}</b><small>${DESCRIPTIONS[c]}</small></span>
    <span class="switch small"><input type="checkbox" data-cat="${c}" ${s.categories[c] !== false ? 'checked' : ''}><span></span></span></label>`).join('');
  $('#colorByCategory').checked = s.colorByCategory;
  $('#useLanguageTool').checked = s.useLanguageTool;
  $('#dictCount').textContent = s.dictionary.length + (s.dictionary.length === 1 ? ' word' : ' words');
}

$('#enabled').addEventListener('change', (e) => save({ enabled: e.target.checked }));
$('#site').addEventListener('change', (e) => {
  const set = new Set(s.disabledSites);
  e.target.checked ? set.delete(host) : set.add(host);
  save({ disabledSites: Array.from(set) });
});
$('#tones').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) save({ tone: b.dataset.tone }); });
$('#cats').addEventListener('change', (e) => { const c = e.target.dataset.cat; if (c) save({ categories: Object.assign({}, s.categories, { [c]: e.target.checked }) }); });
$('#colorByCategory').addEventListener('change', (e) => save({ colorByCategory: e.target.checked }));
$('#useLanguageTool').addEventListener('change', (e) => save({ useLanguageTool: e.target.checked }));
$('#clearDict').addEventListener('click', () => save({ dictionary: [] }));
