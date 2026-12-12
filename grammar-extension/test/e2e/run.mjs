// End-to-end test: loads dist/ into Chromium and drives the playground. Run `npm run build` first.
// Usage: node test/e2e/run.mjs [screenshotDir]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ext = join(root, 'dist');
const shots = process.argv[2] || null;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

// static server for the playground
const server = createServer(async (req, res) => {
  const path = join(root, 'test/playground', decodeURIComponent((req.url || '/').split('?')[0]).replace(/\/$/, '/index.html'));
  try {
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': extname(path) === '.html' ? 'text/html' : 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const ctx = await chromium.launchPersistentContext('', {
  headless: true, channel: 'chromium', viewport: { width: 1100, height: 900 }, deviceScaleFactor: shots ? 2 : 1,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`]
});
const errors = [];
const watch = (p, label) => {
  p.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(`${label}: ${m.text()}`); });
};
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const extId = sw.url().split('/')[2];

// helpers that read our shadow DOM
const segs = (frame) => frame.evaluate(() => {
  const r = document.querySelector('proofmark-root');
  return r && r.shadowRoot ? [...r.shadowRoot.querySelectorAll('.ul')].map((u) => { const b = u.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top, w: b.width }; }) : [];
});
const boxOf = (page, sel) => page.$eval(sel, (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; });
const inBox = (s, bx) => s.x >= bx.l && s.x <= bx.r && s.y >= bx.t - 2 && s.y <= bx.b + 2;
const card = (page) => page.evaluate(() => {
  const c = document.querySelector('proofmark-root')?.shadowRoot?.querySelector('.card');
  return c && !c.hidden ? { title: c.querySelector('.title')?.textContent || '', preview: c.querySelector('.preview')?.textContent || '', pinned: c.classList.contains('pinned') } : null;
});
async function hoverFind(page, sel, re) {
  const bx = await boxOf(page, sel);
  for (const s of (await segs(page)).filter((s) => inBox(s, bx))) {
    await page.keyboard.press('Escape');
    await page.mouse.move(2, 2); await page.waitForTimeout(60);
    await page.mouse.move(s.x, s.y - 5); await page.waitForTimeout(280);
    const c = await card(page);
    if (c && re.test(c.title)) return { seg: s, card: c };
  }
  return null;
}
const clickIn = async (page, sel) => {
  const p = await page.evaluate((s) => { const el = document.querySelector('proofmark-root').shadowRoot.querySelector(s); if (!el || el.hidden) return null; const b = el.getBoundingClientRect(); return { x: b.left + Math.min(20, b.width / 2), y: b.top + b.height / 2 }; }, sel);
  if (p) await page.mouse.click(p.x, p.y);
  return !!p;
};

const page = await ctx.newPage();
watch(page, 'playground');
await page.goto(url);
await page.waitForTimeout(2500);

// 1. every field is checked on load, without clicking
let all = await segs(page);
for (const sel of ['#ta', '#ce', '#in']) {
  const bx = await boxOf(page, sel);
  const n = all.filter((s) => inBox(s, bx)).length;
  check(`underlines on load: ${sel}`, n > 0, `${n} segments`);
}
const frame = page.frames().find((f) => f.url() === 'about:srcdoc');
const nFrame = frame ? (await segs(frame)).length : 0;
check('underlines on load: iframe editor', nFrame > 0, `${nFrame} segments`);
const sensitive = [];
for (const sel of ['#pw', '#cc', '#otp']) { const bx = await boxOf(page, sel); sensitive.push(...all.filter((s) => inBox(s, bx))); }
check('sensitive fields are never checked', sensitive.length === 0);
if (shots) await page.screenshot({ path: join(shots, 'e2e-1-onload.png') });

// 2. scrolled container: field below the fold gets underlines once scrolled in
await page.$eval('#scroller', (el) => el.scrollIntoView());
await page.$eval('#scroller', (el) => { el.scrollTop = 120; });
await page.waitForTimeout(400);
const nScroll = (await segs(page)).length;
const scrollBox = await boxOf(page, '#ta2');
check('underlines in a scrolled container', (await segs(page)).some((s) => inBox(s, scrollBox)), `${nScroll} total`);

// 3. field added later is detected without focus
await page.click('#add');
await page.mouse.move(2, 2);
await page.waitForTimeout(3200);
const addedBox = await boxOf(page, '#added');
check('field added after load is checked without focus', (await segs(page)).some((s) => inBox(s, addedBox)));

// 4. passive voice: hover shows a full rewrite, clicking applies it
await page.$eval('#ta', (el) => el.scrollIntoView({ block: 'center' }));
await page.waitForTimeout(300);
const passive = await hoverFind(page, '#ta', /active voice/i);
check('hover card shows an active-voice rewrite', !!passive && /The intern wrote the report/.test(passive.card.preview), passive ? passive.card.preview.slice(0, 60) : 'no card');
if (shots) await page.screenshot({ path: join(shots, 'e2e-2-passive.png') });
if (passive) {
  await clickIn(page, '.preview');
  await page.waitForTimeout(500);
  check('clicking the preview applies the rewrite', (await page.inputValue('#ta')).includes('The intern wrote the report.'));
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await page.waitForTimeout(300);
  check('undo restores the original text', (await page.inputValue('#ta')).includes('The report was written by the intern.'));
}

// 5. dismiss removes the suggestion
await page.keyboard.press('Escape');
const before = (await segs(page)).length;
const any = await hoverFind(page, '#in', /./);
if (any) { await page.evaluate(() => { const b = [...document.querySelector('proofmark-root').shadowRoot.querySelectorAll('.card [data-act="dismiss"]')][0]; b && b.click(); }); }
await page.waitForTimeout(400);
check('dismiss removes a suggestion', !!any && (await segs(page)).length < before, `${before} → ${(await segs(page)).length}`);

// 6. click pins the card; Tab moves to the next suggestion; Enter accepts
await page.$eval('#ce', (el) => el.scrollIntoView({ block: 'center' }));
await page.waitForTimeout(300);
const ceBox = await boxOf(page, '#ce');
const ceSeg = (await segs(page)).find((s) => inBox(s, ceBox));
if (ceSeg) {
  await page.mouse.click(ceSeg.x, ceSeg.y - 5);
  await page.waitForTimeout(250);
  const c1 = await card(page);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(250);
  const c2 = await card(page);
  check('click pins the card', !!c1 && c1.pinned);
  check('Tab moves to the next suggestion', !!c2 && !!c1 && c2.preview !== c1.preview, c2 ? c2.title : 'none');
  const textBefore = await page.$eval('#ce', (el) => el.innerText);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const textAfter = await page.$eval('#ce', (el) => el.innerText);
  check('Enter accepts the pinned suggestion', textBefore !== textAfter && !textAfter.includes('\n\n\n'));
} else check('click pins the card', false, 'no underline in #ce');

// 7. badge opens the panel with grouped suggestions; accept-all in a category
await page.click('#ta');
await page.waitForTimeout(300);
await clickIn(page, '.badge');
await page.waitForTimeout(300);
const groups = await page.evaluate(() => [...document.querySelector('proofmark-root').shadowRoot.querySelectorAll('.panel .gh')].map((g) => g.textContent));
check('panel groups suggestions by category', groups.length >= 2, groups.map((g) => g.replace(/Accept all.*/, '').trim()).join(' | '));
if (shots) await page.screenshot({ path: join(shots, 'e2e-3-panel.png') });
await page.keyboard.press('Escape');

// 8. performance: turn on the overlay, type into the long document, read the numbers
const opts = await ctx.newPage();
watch(opts, 'options');
await opts.goto(`chrome-extension://${extId}/src/options/index.html`);
await opts.waitForTimeout(400);
await opts.evaluate(async () => {
  const cur = (await chrome.storage.sync.get('settings')).settings || {};
  await chrome.storage.sync.set({ settings: { ...cur, showPerfOverlay: true } });
});
await page.bringToFront();
await page.$eval('#long', (el) => el.scrollIntoView({ block: 'center' }));
await page.click('#long', { position: { x: 30, y: 20 } });
await page.waitForTimeout(500);
const longBox = await boxOf(page, '#long');
check('long (10k-word) document is checked', (await segs(page)).some((s) => inBox(s, longBox)));
const typed = 'Adding a sentence while the document is being checked. ';
const t0 = Date.now();
for (const ch of typed.repeat(4)) await page.keyboard.type(ch, { delay: 15 });
const typingMs = Date.now() - t0;
await page.waitForTimeout(1200);
const perfText = await page.evaluate(() => document.querySelector('proofmark-root').shadowRoot.querySelector('.perf')?.textContent || '');
const med = Number((/keystroke\s+median ([\d.]+)/.exec(perfText) || [])[1]);
check('perf overlay reports keystroke overhead', Number.isFinite(med), perfText.split('\n').slice(1, 4).join(' / '));
console.log(`      typed ${typed.length * 4} chars in ${typingMs} ms`);
if (shots) await page.screenshot({ path: join(shots, 'e2e-4-perf.png') });

// 9. extension pages render
await opts.setViewportSize({ width: 760, height: 1400 });
await opts.waitForTimeout(200);
check('options page renders', await opts.locator('h1', { hasText: 'Proofmark settings' }).count() === 1);
if (shots) await opts.screenshot({ path: join(shots, 'e2e-5-options.png'), fullPage: true });
const pop = await ctx.newPage();
watch(pop, 'popup');
await pop.setViewportSize({ width: 320, height: 560 });
await pop.goto(`chrome-extension://${extId}/src/popup/index.html`);
await pop.waitForTimeout(400);
check('popup renders', await pop.locator('h1', { hasText: 'Proofmark' }).count() === 1);
if (shots) await pop.screenshot({ path: join(shots, 'e2e-6-popup.png'), fullPage: true });
const ed = await ctx.newPage();
watch(ed, 'editor');
await ed.goto(`chrome-extension://${extId}/src/editor/index.html`);
await ed.waitForTimeout(1500);
const nEd = (await segs(ed)).length;
check('editor page checks the document on open', nEd > 0, `${nEd} segments`);
if (shots) await ed.screenshot({ path: join(shots, 'e2e-7-editor.png') });

check('no page or console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await ctx.close();
server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
