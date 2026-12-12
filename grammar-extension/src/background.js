// Service worker: optional LanguageTool lookups (off by default; enabled from the popup).
const LT_URL = 'https://api.languagetool.org/v2/check';

chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'install') chrome.storage.sync.set({ enabled: true });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== 'lt-check') return false;
  const body = new URLSearchParams({ text: msg.text, language: msg.language || 'en-US', enabledOnly: 'false' });
  fetch(LT_URL, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
    .then((j) => sendResponse({ ok: true, matches: j.matches || [] }))
    .catch((e) => sendResponse({ ok: false, error: String(e) }));
  return true; // async response
});
