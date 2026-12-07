// Pulls today's menus from UVA Dine's public menu site (virginia.mydininghub.com)
// by opening each location page in a headless browser and recording the menu
// data the page itself loads. Writes data/menus/<date>.json and data/menus/latest.json.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://virginia.mydininghub.com/en/location/';
const LOCATIONS = [
  { key: 'fresh-food-company', label: 'Fresh Food Co' },
  { key: 'observatory-hill-dining-room', label: 'O-Hill' },
  { key: 'bodega', label: 'Bodega' },
  { key: 'twisted-tortilla-at-the-castle', label: 'Twisted Tortilla' },
];
const OUT_DIR = path.resolve(process.argv[2] || 'data/menus');
const KEEP_DAYS = 21;
const TZ = 'America/New_York';

const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const NUTRIENT_MAP = {
  calories: 'kcal', protein: 'protein', total_carbohydrates: 'carbs', total_fat: 'fat',
  dietary_fiber: 'fiber', sugars: 'sugar', includes_added_sugars: 'addedSugar', sodium: 'sodium',
  saturated_fat: 'satFat', trans_fat: 'transFat', cholesterol: 'chol', calcium: 'calcium',
  iron: 'iron', vitamin_a: 'vitA', vitamin_c: 'vitC', vitamin_d: 'vitD', potassium: 'potassium',
};

function nutrients(src) {
  const n = {};
  for (const [from, to] of Object.entries(NUTRIENT_MAP)) {
    const v = src[from];
    if (v === undefined || v === null || v === '') continue;
    const num = Number(v);
    if (Number.isFinite(num)) n[to] = Math.round(num * 10) / 10;
  }
  return n;
}

function attrs(product) {
  const a = {};
  for (const { name, value } of product.attributes || []) a[name] = value;
  return a;
}

function normalizeProduct(p) {
  const a = attrs(p);
  const item = {
    id: p.sku,
    name: (a.marketing_name || p.name || '').trim(),
    desc: (a.marketing_description || '').trim() || undefined,
    serving: (a.serving_combined || '').trim() || undefined,
    n: nutrients(a),
    tags: undefined,
  };
  if (a.allergen_statement) item.allergens = a.allergen_statement;
  if (p.__typename === 'Catalog_ComplexProductView' && a.configurable_option_attributes) {
    let conf = {};
    try { conf = JSON.parse(a.configurable_option_attributes); } catch { /* ignore */ }
    const titles = {};
    for (const opt of p.options || []) for (const v of opt.values || []) titles[v.id] = v.title;
    item.variants = Object.entries(conf).map(([id, v]) => ({ id: v.sku, serving: titles[id] || '', n: nutrients(v) }));
    if (item.variants.length) { item.n = item.variants[0].n; item.serving = item.variants[0].serving; }
  }
  return item;
}

// ---- opening hours ("Mo-Th 11:00-14:00; Fr 11:00-14:15; Sa off") ----
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
function dayInSpec(spec, dow) {
  return spec.split(',').some(part => {
    const [a, b] = part.split('-');
    const ia = DAYS.indexOf(a), ib = b ? DAYS.indexOf(b) : ia;
    if (ia < 0 || ib < 0) return false;
    return ia <= ib ? dow >= ia && dow <= ib : dow >= ia || dow <= ib;
  });
}
function hoursFor(rule, dow) {
  let result = null;
  for (const raw of (rule || '').split(';')) {
    const m = raw.trim().match(/^([A-Za-z,-]+)\s+(.+)$/);
    if (!m || !dayInSpec(m[1], dow)) continue;
    if (m[2].trim() === 'off') { result = []; continue; }
    result = m[2].split(',').map(r => r.trim().split('-')).filter(r => r.length === 2);
  }
  return result || [];
}
function todaysHours(hoursOfOperation, date) {
  const schedules = hoursOfOperation?.schedule || [];
  const special = schedules.find(s => s.type === 'special' && s.start_date <= date && date <= s.end_date);
  const sched = special || schedules.find(s => s.type === 'standard') || schedules[0];
  const dow = new Date(date + 'T12:00:00Z').getUTCDay();
  const out = {};
  for (const mp of sched?.meal_periods || []) {
    const h = hoursFor(mp.opening_hours, dow);
    if (h.length) out[mp.meal_period] = h;
  }
  return { hours: out, schedule: sched?.name };
}

async function scrapeLocation(browser, loc) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1800 } });
  let info = null;
  const recipes = new Map();
  page.on('response', async (res) => {
    const url = res.url();
    if (!url.includes('/graphql?')) return;
    const op = new URL(url).searchParams.get('operationName');
    if (op !== 'getLocation' && op !== 'getLocationRecipes') return;
    try {
      const body = await res.json();
      if (op === 'getLocation') info = body?.data?.getLocation;
      else {
        const vars = JSON.parse(new URL(url).searchParams.get('variables') || '{}');
        if (vars.date === today && body?.data?.getLocationRecipes) recipes.set(vars.mealPeriod, body.data.getLocationRecipes);
      }
    } catch { /* body not readable */ }
  });
  await page.goto(SITE + loc.key, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2500);

  const menuButton = () => page.locator('button[data-testid=selectButton]', { hasText: 'Meal:' }).first();
  let options = [];
  if (await menuButton().count()) {
    await menuButton().click();
    await page.waitForTimeout(400);
    options = await page.$$eval('[role=option]', els => els.map(e => e.textContent.trim()));
    for (const opt of options) {
      const btn = menuButton();
      if ((await btn.getAttribute('aria-expanded')) !== 'true') { await btn.click(); await page.waitForTimeout(300); }
      await page.locator('[role=option]', { hasText: opt }).first().click();
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(1200);
    }
  }
  await page.close();

  const ca = info?.commerceAttributes || {};
  const periodName = Object.fromEntries((ca.meal_periods || []).map(m => [m.id, m.name]));
  const stationName = Object.fromEntries((ca.children || []).map(c => [c.id, c.name]));
  const stationOrder = Object.fromEntries((ca.children || []).map(c => [c.id, c.position]));
  const { hours, schedule } = todaysHours(info?.aemAttributes?.hoursOfOperation, today);

  const periods = [];
  for (const [mpId, r] of recipes) {
    const products = new Map((r.products?.items || []).map(p => [p.sku, p]));
    const day = (r.locationRecipesMap?.dateSkuMap || []).find(d => d.date === today) || r.locationRecipesMap?.dateSkuMap?.[0];
    const stations = [];
    for (const st of day?.stations || []) {
      const skus = [...(st.skus?.simple || []), ...(st.skus?.configurable || []).map(c => c.sku)];
      const items = skus.map(s => products.get(s)).filter(Boolean).map(normalizeProduct).filter(i => i.name);
      if (items.length) stations.push({ id: st.id, name: stationName[st.id] || 'Station', order: stationOrder[st.id] ?? 99, items });
    }
    stations.sort((a, b) => a.order - b.order);
    const name = periodName[mpId] || (mpId == null ? 'All Day' : String(mpId));
    if (stations.length) periods.push({ id: mpId, name, stations: stations.map(({ order, ...s }) => s) });
  }
  const pos = Object.fromEntries((ca.meal_periods || []).map(m => [m.name, m.position]));
  periods.sort((a, b) => (pos[a.name] ?? 999) - (pos[b.name] ?? 999));
  const count = periods.reduce((t, p) => t + p.stations.reduce((u, s) => u + s.items.length, 0), 0);
  console.log(`${loc.key}: ${periods.length} meal periods, ${count} items (dropdown: ${options.join(', ') || 'none'})`);
  return { name: info?.aemAttributes?.name || loc.label, label: loc.label, schedule, hours, periods };
}

const browser = await chromium.launch();
const context = await browser.newContext({ timezoneId: TZ });
const result = { date: today, generatedAt: new Date().toISOString(), source: 'virginia.mydininghub.com', locations: {} };
let failures = 0;
for (const loc of LOCATIONS) {
  try { result.locations[loc.key] = await scrapeLocation(context, loc); }
  catch (e) { failures++; console.error(`${loc.key}: FAILED ${e.message}`); }
}
await browser.close();

await fs.mkdir(OUT_DIR, { recursive: true });
const json = JSON.stringify(result);
await fs.writeFile(path.join(OUT_DIR, `${today}.json`), json);
await fs.writeFile(path.join(OUT_DIR, 'latest.json'), json);

// keep only the last KEEP_DAYS daily files
const files = (await fs.readdir(OUT_DIR)).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
for (const f of files.slice(0, Math.max(0, files.length - KEEP_DAYS))) await fs.unlink(path.join(OUT_DIR, f));
const kept = (await fs.readdir(OUT_DIR)).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map(f => f.slice(0, 10));
await fs.writeFile(path.join(OUT_DIR, 'index.json'), JSON.stringify({ dates: kept, latest: today }));

if (failures === LOCATIONS.length) { console.error('All locations failed'); process.exit(1); }
