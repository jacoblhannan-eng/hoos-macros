const CATS0 = globalThis.GrammarEngine.CATEGORIES;
const DEFAULTS = {
  enabled: true, tone: 'neutral', domain: 'general', dialect: 'auto', disabledSites: [], useLanguageTool: false, colorByCategory: false,
  dictionary: [], categories: Object.fromEntries(Object.keys(CATS0).map((c) => [c, true]))
};
const DESCRIPTIONS = {
  grammar: 'Verb tenses & agreement (incl. tricky cases), pronouns, determiners, tense consistency',
  syntax: 'Clauses, fragments, comma splices, dangling & misplaced modifiers',
  punctuation: 'Commas, apostrophes, quotes & speech, capitalization',
  spelling: 'Typos, confused words, US/UK & term consistency across the draft',
  clarity: 'Wordiness, passive voice with active rewrites, tangled or overlong sentences',
  engagement: 'Natural phrasing, word choice, varied sentences & vocabulary',
  delivery: 'Fit for academic/business/casual, inclusive language, formatting'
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
  document.querySelectorAll('#domains button').forEach((b) => b.classList.toggle('on', b.dataset.domain === s.domain));
  $('#dialect').value = s.dialect;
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
$('#domains').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) save({ domain: b.dataset.domain }); });
$('#dialect').addEventListener('change', (e) => save({ dialect: e.target.value }));
$('#openEditor').addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: chrome.runtime.getURL('src/editor/editor.html') }); window.close(); });
$('#cats').addEventListener('change', (e) => { const c = e.target.dataset.cat; if (c) save({ categories: Object.assign({}, s.categories, { [c]: e.target.checked }) }); });
$('#colorByCategory').addEventListener('change', (e) => save({ colorByCategory: e.target.checked }));
$('#useLanguageTool').addEventListener('change', (e) => save({ useLanguageTool: e.target.checked }));
$('#clearDict').addEventListener('click', () => save({ dictionary: [] }));
