/** Service worker: validates every message and routes it (spec §2 background/). */
import { RequestSchema, type Request } from '../shared/messaging/contracts';
import { clear, del, get, keys, put } from './db';
import { loadSettings, saveSettings } from '../shared/settings/store';

const SUPPRESS_AFTER = 3;

async function suppressedList(): Promise<string[]> {
  const all = await keys('dismissCounts');
  const out: string[] = [];
  for (const k of all) if (((await get<number>('dismissCounts', k)) ?? 0) >= SUPPRESS_AFTER) out.push(k);
  return out;
}

async function handle(msg: Request): Promise<unknown> {
  switch (msg.type) {
    case 'ping':
      return { ok: true, version: chrome.runtime.getManifest().version };
    case 'dictionary/list':
      return { words: (await keys('dictionary')).sort() };
    case 'dictionary/add':
      await put('dictionary', msg.word.toLowerCase(), Date.now());
      return { words: (await keys('dictionary')).sort() };
    case 'dictionary/remove':
      await del('dictionary', msg.word.toLowerCase());
      return { words: (await keys('dictionary')).sort() };
    case 'dismissals/list':
      return { keys: await keys('dismissals'), suppressed: await suppressedList() };
    case 'dismissals/add': {
      await put('dismissals', msg.key, Date.now());
      // spec §5.5: three dismissals of the same check on a site suppress it there
      const countKey = `${msg.host}|${msg.checkId}`;
      const n = ((await get<number>('dismissCounts', countKey)) ?? 0) + 1;
      await put('dismissCounts', countKey, n);
      return { keys: await keys('dismissals'), suppressed: await suppressedList(), newlySuppressed: n === SUPPRESS_AFTER ? msg.checkId : null };
    }
    case 'dismissals/clear':
      await clear('dismissals');
      await clear('dismissCounts');
      return { keys: [], suppressed: [] };
    case 'editor/open':
      await chrome.tabs.create({ url: chrome.runtime.getURL('src/editor/index.html') });
      return { ok: true };
  }
}

chrome.runtime.onMessage.addListener((raw: unknown, _sender, sendResponse: (r: unknown) => void) => {
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) {
    sendResponse({ error: 'invalid message' });
    return false;
  }
  handle(parsed.data).then(sendResponse, (e: unknown) => sendResponse({ error: e instanceof Error ? e.message : String(e) }));
  return true; // async response
});

chrome.runtime.onInstalled.addListener(() => {
  // normalize (and migrate) whatever settings exist
  void loadSettings().then((s) => saveSettings(s));
});
