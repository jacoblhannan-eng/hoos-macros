// Split a dining-hall dish into its parts so you can log only what you ate.
//
// The menu publishes one set of numbers for the whole dish. To estimate the parts:
//  1. Find the parts in the dish name + description (e.g. "jasmine rice", "chicken", "curry sauce").
//  2. Start each part at a typical USDA-style portion (LIB below).
//  3. Scale the portions so the parts add up to the dish's published protein, carbs and fat
//     (least squares, keeping portions close to typical proportions).
//  4. If the parts still fall well short of the dish's calories, the gap becomes "Other (oil, sauce…)".
//  5. Every nutrient is then shared out so the parts add up exactly to the published dish.

// [label, grams in typical portion, portion text, kcal, protein, carbs, fat, fiber, sugar, sodium, satFat, regex]
// Order matters: more specific phrases come first and "use up" the words they match.
const RAW = [
  // patties / composite proteins first
  ['Veggie burger patty', 85, '1 patty', 170, 10, 25, 4, 6, 1, 400, 0.6, /black bean burger|gardenburger|veggie (?:burger|patty)|plant[- ]based (?:burger|patty)/],
  ['Plant-based "chicken"', 85, '3 oz', 170, 15, 8, 8, 3, 1, 450, 0.8, /plant[- ]based chicken(?: strips)?/],
  ['Plant-based chorizo / meat', 85, '3 oz', 190, 13, 8, 12, 3, 1, 500, 1.5, /plant[- ]based (?:chorizo|sausage|meat|crumbles?)/],
  ['Turkey patty', 85, '1 patty', 170, 17, 0, 10, 0, 0, 90, 2.8, /turkey (?:burger )?patty/],
  ['Burger patty', 85, '1 patty (3 oz)', 220, 20, 0, 15, 0, 0, 70, 6, /\b(?:smash )?burger\b|\bbeef patty\b/],
  ['Meatballs', 85, '3 meatballs', 220, 13, 8, 15, 0.5, 1.5, 450, 5.5, /(?:(?:halal|beef|chicken|turkey|pork|italian|&|and)\s+)*meatballs?/],
  ['Fried fish', 85, '3 oz', 200, 15, 12, 10, 0.5, 0.5, 350, 2, /fried (?:pollock|fish|cod|tilapia)|fish (?:sticks|fillet)/],
  ['Fish', 85, '3 oz', 140, 20, 0, 6, 0, 0, 80, 1.2, /\b(?:salmon|pollock|cod|tilapia|fish|tuna)\b(?! salad)/],
  ['Tuna salad', 100, '1/2 cup', 190, 16, 5, 11, 0, 1, 400, 1.8, /tuna salad/],
  ['Shrimp', 85, '3 oz', 100, 20, 1, 1.5, 0, 0, 500, 0.3, /\bshrimp\b/],
  ['Breaded / fried chicken', 85, '3 oz', 230, 18, 12, 12, 0.5, 0.5, 550, 2.5, /(?:fried|breaded|crispy|popcorn|nashville) chicken|chicken (?:tenders|nuggets|strips|cutlet|fingers)/],
  ['Chicken', 85, '3 oz', 150, 24, 0, 6, 0, 0, 300, 1.6, /\bchicken\b/],
  ['Beef', 85, '3 oz', 210, 22, 0, 13, 0, 0, 60, 5, /\b(?:beef|steak|tri[- ]tip|brisket|carne asada|barbacoa|ground beef|bulgogi)\b/],
  ['Pork', 85, '3 oz', 200, 22, 0, 12, 0, 0, 60, 4, /\b(?:pork|carnitas|al pastor)\b/],
  ['Sausage', 55, '1 link (2 oz)', 170, 8, 1, 15, 0, 0.5, 450, 5, /\bsausage\b|\bchorizo\b|\bpepperoni\b|\bhot dog\b/],
  ['Turkey (sliced)', 56, '2 oz', 60, 11, 2, 1, 0, 1, 500, 0.3, /\bturkey\b/],
  ['Ham', 56, '2 oz', 60, 10, 1, 2, 0, 1, 600, 0.6, /\bham\b/],
  ['Bacon', 16, '2 slices', 90, 6, 0, 7, 0, 0, 380, 2.3, /\bbacon\b/],
  ['Tofu', 85, '3 oz', 80, 9, 2, 5, 1, 0.5, 10, 0.7, /\btofu\b/],
  ['Egg', 50, '1 egg', 78, 6.3, 0.6, 5.3, 0, 0.2, 62, 1.6, /\beggs?\b/],
  // starches
  ['Sweet potato', 100, '1/2 cup', 90, 2, 21, 0.2, 3.3, 6.5, 40, 0, /sweet potato(?:es)?/],
  ['Fries / potatoes', 85, '1/2 cup', 130, 2, 18, 6, 2, 0.5, 250, 1, /\bfries\b|\bpotato(?:es)?\b|tater tots|hash browns?/],
  ['Tortilla chips', 28, '1 oz', 140, 2, 18, 7, 1.5, 0, 110, 1, /tortilla chips|\bchips\b|\bnachos?\b/],
  ['Brown rice', 195, '1 cup', 218, 4.5, 46, 1.6, 3.5, 0.7, 10, 0.3, /brown rice/],
  ['Sushi rice', 160, '1 cup', 240, 4.4, 53, 0.4, 0.6, 6, 300, 0.1, /sushi rice/],
  ['Rice', 160, '1 cup', 205, 4.3, 45, 0.4, 0.6, 0, 5, 0.1, /\b(?:jasmine |white |yellow |spanish |fried |coconut |cilantro[- ]lime |basmati )?rice\b/],
  ['Quinoa', 185, '1 cup', 222, 8, 39, 3.6, 5, 1.6, 13, 0.4, /\bquinoa\b/],
  ['Lentils', 100, '1/2 cup', 115, 9, 20, 0.4, 8, 1.8, 2, 0.1, /\blentils?\b/],
  ['Noodles', 140, '1 cup', 190, 6, 38, 1.5, 1.8, 0.8, 200, 0.2, /\b(?:udon|lo mein|ramen|rice |egg )?noodles?\b|\budon\b/],
  ['Pasta', 140, '1 cup', 220, 8, 43, 1.3, 2.5, 0.8, 1, 0.3, /\b(?:pasta|penne|spaghetti|bow[- ]ties?|macaroni|rigatoni|ziti|linguine|fettuccine|orzo|tortellini|ravioli|gnocchi)\b/],
  ['Corn tortilla', 26, '1 tortilla', 52, 1.4, 11, 0.7, 1.5, 0.2, 10, 0.1, /corn tortillas?|\btostadas?\b|\btacos?\b/],
  ['Flour tortilla / wrap', 72, '1 large (10")', 210, 5.5, 35, 5, 2, 1, 450, 1.8, /\b(?:flour |spinach |whole grain |whole wheat )?(?:tortillas?|wraps?)\b|\bquesadilla\b|\bburrito\b/],
  ['Pita', 60, '1 pita', 165, 5.5, 33, 0.7, 1.3, 0.8, 320, 0.1, /\bpitas?\b|\bnaan\b|\bflatbread\b/],
  ['Croissant', 57, '1 croissant', 230, 5, 26, 12, 1.5, 6, 260, 6.6, /\bcroissants?\b/],
  ['Bun / roll', 55, '1 bun', 150, 5, 27, 2.5, 1.2, 3.5, 270, 0.6, /\b(?:bun|roll|hoagie|sub roll|biscuit)s?\b/],
  ['Bread', 64, '2 slices', 160, 6, 30, 2, 2.5, 3, 300, 0.4, /\b(?:bread|toast|ciabatta|sourdough|multigrain)\b/],
  ['Pizza crust', 60, '1 slice of crust', 160, 5, 30, 2, 1.2, 2, 320, 0.4, /\bpizza\b|\bcalzone\b/],
  // beans
  ['Beans', 86, '1/2 cup', 115, 7.5, 20, 0.5, 7.5, 0.3, 200, 0.1, /\b(?:black|pinto|kidney|white|refried|cannellini) beans\b/],
  ['Chickpeas', 82, '1/2 cup', 135, 7, 22, 2, 6, 4, 200, 0.2, /\bchickpeas?\b|garbanzo/],
  // dairy
  ['Cheese', 28, '1 oz', 110, 7, 1, 9, 0, 0.2, 180, 5.5, /\b(?:american|cheddar|mozzarella|parmesan|asiago|feta|ricotta|provolone|swiss|pepper jack|monterey jack|cotija|queso fresco|goat|blue|white cheddar)?\s*cheese\b|\bmozzarella\b|\bparmesan\b|\bfeta\b|\bricotta\b|\basiago\b|\bcheddar\b/],
  ['Queso', 60, '1/4 cup', 100, 4, 4, 8, 0, 2, 450, 4.5, /\bqueso\b/],
  ['Sour cream', 30, '2 tbsp', 60, 1, 1, 6, 0, 1, 15, 3.5, /sour cream|\bcrema\b/],
  ['Cream cheese', 28, '1 oz', 100, 2, 1, 10, 0, 1, 90, 5.7, /cream cheese/],
  // sauces & spreads
  ['Curry sauce', 60, '1/4 cup', 100, 1, 5, 9, 0.5, 2.5, 350, 7, /(?:red |green |yellow |coconut )?curry(?: sauce)?/],
  ['Alfredo / cream sauce', 60, '1/4 cup', 110, 2, 3, 10, 0, 1, 330, 6, /\balfredo\b|cream sauce|\bcarbonara\b|\bvodka sauce\b|\brosa\b/],
  ['Tomato sauce', 125, '1/2 cup', 70, 2, 10, 2.5, 2.5, 6, 450, 0.4, /\b(?:marinara|pomodoro|tomato sauce|pizza sauce|red sauce|tinga|salsa roja)\b/],
  ['Spicy mayo / aioli', 14, '1 tbsp', 90, 0, 0.5, 10, 0, 0.3, 100, 1.5, /\b(?:spicy |chipotle |sriracha |plant based chipotle )?(?:mayo|mayonnaise|aioli|alioli)\b/],
  ['BBQ sauce', 34, '2 tbsp', 60, 0, 15, 0, 0, 12, 300, 0, /\bbbq sauce\b|barbecue sauce|\bbbq\b/],
  ['Savory sauce (soy / teriyaki / Asian)', 36, '2 tbsp', 50, 1, 9, 1, 0, 6, 700, 0.1, /\b(?:dan dan|teriyaki|soy|stir[- ]fry|hoisin|sesame soy|orange|general tso'?s?|sweet chili|peanut|satay) sauce\b|\bteriyaki\b|\bgochujang\b/],
  ['Pesto', 30, '2 tbsp', 90, 2, 1, 9, 0.5, 0.2, 200, 1.5, /\bpesto\b/],
  ['Hummus', 30, '2 tbsp', 70, 2, 6, 5, 1.5, 0.1, 115, 0.7, /\bhummus\b/],
  ['Tzatziki / yogurt sauce', 30, '2 tbsp', 30, 1, 2, 2, 0, 1.5, 70, 1, /\btzatziki\b|yogurt sauce/],
  ['Guacamole / avocado', 60, '1/4 cup', 90, 1, 5, 8, 4, 0.5, 120, 1.2, /\bguacamole\b|\bavocados?\b/],
  ['Dressing', 30, '2 tbsp', 100, 0, 4, 9, 0, 3, 280, 1.4, /\b(?:vinaigrette|dressing|ranch|caesar)\b/],
  ['Salsa / pico', 60, '1/4 cup', 15, 0.5, 3, 0, 1, 2, 230, 0, /\bsalsa\b|pico de gallo|\bpico\b/],
  ['Sauce', 36, '2 tbsp', 45, 0.5, 6, 2, 0.2, 4, 300, 0.4, /\bsauce\b|\bglaze\b|\bgravy\b/],
  // vegetables & small toppings
  ['Broccoli', 78, '1/2 cup', 27, 2, 5, 0.3, 2.5, 1, 30, 0, /\bbroccoli\b/],
  ['Spinach / greens', 45, '1/2 cup', 15, 2, 2.5, 0.2, 1.5, 0.3, 60, 0, /\b(?:spinach|kale|arugula|greens|bok choy)\b/],
  ['Lettuce', 50, '1 cup', 8, 0.6, 1.5, 0.1, 1, 0.6, 5, 0, /\b(?:lettuce|romaine|spring mix)\b/],
  ['Kimchi / cabbage', 75, '1/2 cup', 12, 1, 2.5, 0.2, 1.5, 1, 300, 0, /\bkimchi\b|\bcabbage\b|\bslaw\b|\bcoleslaw\b/],
  ['Tomato', 45, '1/4 cup', 8, 0.4, 1.8, 0.1, 0.5, 1.2, 2, 0, /\btomato(?:es)?\b/],
  ['Cucumber', 30, '1/4 cup', 4, 0.2, 1, 0, 0.2, 0.5, 60, 0, /\bcucumbers?\b|\bpickles?\b/],
  ['Onions', 40, '1/4 cup', 16, 0.4, 3.7, 0, 0.7, 1.7, 2, 0, /\b(?:red |sweet |caramelized |pickled )?onions?\b/],
  ['Peppers', 40, '1/4 cup', 10, 0.4, 2.3, 0.1, 0.8, 1.2, 2, 0, /\b(?:bell |red |green |poblano |roasted )?peppers?\b|\bfajita veg(?:gies|etables)\b/],
  ['Jalapeño', 15, '1 tbsp', 4, 0.1, 0.9, 0, 0.4, 0.6, 100, 0, /\bjalape[nñ]os?\b/],
  ['Mushrooms', 35, '1/2 cup', 10, 1.1, 1.4, 0.2, 0.4, 0.7, 2, 0, /\bmushrooms?\b/],
  ['Zucchini / squash', 90, '1/2 cup', 18, 1.2, 3.5, 0.3, 1, 2, 5, 0.1, /\b(?:zucchini|squash)\b/],
  ['Carrots', 35, '1/4 cup', 14, 0.3, 3.3, 0.1, 1, 1.6, 25, 0, /\bcarrots?\b|\bdaikon\b/],
  ['Corn', 40, '1/4 cup', 35, 1.3, 8, 0.5, 1, 1.2, 1, 0.1, /\bcorn\b/],
  ['Peas / snow peas', 40, '1/4 cup', 30, 2, 5, 0.1, 2, 2, 2, 0, /\b(?:snow )?peas\b/],
  ['Green beans', 60, '1/2 cup', 20, 1, 4.5, 0.1, 2, 2, 3, 0, /green beans/],
  ['Water chestnuts', 35, '1/4 cup', 30, 0.4, 7, 0, 1, 1.5, 3, 0, /water chestnuts?/],
  ['Olives', 17, '2 tbsp', 20, 0.1, 1, 2, 0.5, 0, 150, 0.3, /\bolives?\b/],
  ['Scallions', 6, '1 tbsp', 2, 0.1, 0.4, 0, 0.2, 0.1, 1, 0, /\b(?:scallions?|green onions?)\b/],
];
const SAUCES = new Set(['Curry sauce', 'Alfredo / cream sauce', 'Tomato sauce', 'Spicy mayo / aioli', 'BBQ sauce', 'Savory sauce (soy / teriyaki / Asian)', 'Pesto', 'Tzatziki / yogurt sauce', 'Dressing', 'Salsa / pico', 'Queso']);
const LIB = RAW.map(([label, g, portion, kcal, protein, carbs, fat, fiber, sugar, sodium, satFat, re]) =>
  ({ label, g, portion, sauce: SAUCES.has(label), generic: label === 'Sauce', re: new RegExp(re.source, 'gi'), n: { kcal, protein, carbs, fat, fiber, sugar, sodium, satFat } }));

const FIT = ['protein', 'carbs', 'fat'];

/** Which parts appear in the text, in the order they are mentioned. */
export function detectParts(name, desc = '') {
  const text = `${name} . ${desc}`.toLowerCase().replace(/\s+/g, ' ');
  const used = new Array(text.length).fill(false);
  const found = [];
  for (const lib of LIB) {
    if (lib.generic && found.some(f => f.lib.sauce)) continue; // "tzatziki sauce" is one sauce, not two
    lib.re.lastIndex = 0;
    let m, first = null;
    while ((m = lib.re.exec(text))) {
      const a = m.index, b = a + m[0].length;
      if (m[0].trim() === '') { lib.re.lastIndex++; continue; }
      if (used.slice(a, b).some(Boolean)) continue;
      for (let i = a; i < b; i++) used[i] = true;
      if (first == null) first = a;
    }
    if (first != null) found.push({ lib, at: first });
  }
  return found.sort((x, y) => x.at - y.at).map(f => f.lib);
}

// Projected-gradient least squares: parts scaled by s_i ≥ 0 should add up to the dish's
// protein/carbs/fat (errors measured relative to the dish), with a gentle pull toward
// "everything in typical proportions" (all s_i equal to one common scale c).
function fitScales(parts, T) {
  const wk = FIT.map(k => 1 / Math.max(T[k] || 0, 3) ** 2);
  const A = FIT.map(k => parts.map(p => p.n[k] || 0));
  const tv = FIT.map(k => T[k] || 0);
  // common scale c: 1-D weighted least squares with all s_i = c
  let num = 0, den = 0;
  FIT.forEach((_, k) => { const row = A[k].reduce((x, y) => x + y, 0); num += wk[k] * row * tv[k]; den += wk[k] * row * row; });
  const c = den > 0 ? Math.max(0.05, num / den) : 1;
  const lambda = 0.08;
  const s = parts.map(() => c);
  let L = 2 * lambda / (c * c);
  FIT.forEach((_, k) => { L += 2 * wk[k] * A[k].reduce((x, y) => x + y * y, 0); });
  const step = 1 / L;
  for (let it = 0; it < 6000; it++) {
    const r = FIT.map((_, k) => A[k].reduce((acc, a, i) => acc + a * s[i], 0) - tv[k]);
    for (let i = 0; i < s.length; i++) {
      let g = 2 * lambda * (s[i] - c) / (c * c);
      FIT.forEach((_, k) => { g += 2 * wk[k] * r[k] * A[k][i]; });
      s[i] = Math.max(0, s[i] - step * g);
    }
  }
  return { s, c };
}

/**
 * Estimate each part of a dish. Returns null when the dish can't be split
 * (fewer than two recognisable parts, or no published calories).
 * Parts: [{label, portion, grams, scale, n}] whose n add up to dishN.
 */
export function splitDish(name, desc, dishN) {
  if (!dishN || !(dishN.kcal > 0)) return null;
  const found = detectParts(name, desc);
  if (found.length < 2) return null;
  const T = dishN;
  const { s } = fitScales(found, T);
  const parts = found.map((lib, i) => ({ label: lib.label, portion: lib.portion, typicalG: lib.g, scale: s[i], raw: Object.fromEntries(Object.entries(lib.n).map(([k, v]) => [k, v * s[i]])) }));
  const fitted = k => parts.reduce((a, p) => a + (p.raw[k] || 0), 0);
  // Leftover carbs/fat the named parts can't explain (cooking oil, sugary sauce, extras) become their own part.
  // Leftover protein is not split off: it almost always belongs to the named protein, so it is shared out below.
  const res = k => Math.max(0, (T[k] || 0) - fitted(k));
  const otherKcal = Math.min(Math.max(0, T.kcal - fitted('kcal')), 4 * res('carbs') + 9 * res('fat'));
  if (otherKcal > Math.max(40, 0.15 * T.kcal)) {
    const raw = { kcal: otherKcal, protein: 0 };
    for (const k of ['carbs', 'fat', 'fiber', 'sugar', 'sodium', 'satFat']) raw[k] = res(k);
    parts.push({ label: 'Other (oil, sauce, extras)', portion: null, typicalG: null, scale: null, raw, other: true });
  }
  // Share every published nutrient out so the parts add up exactly to the dish.
  const share = (k, i) => {
    const base = ['addedSugar'].includes(k) ? 'sugar' : k;
    const tot = parts.reduce((a, p) => a + (p.raw[base] || 0), 0);
    if (tot > 0) return (parts[i].raw[base] || 0) / tot;
    const kt = parts.reduce((a, p) => a + (p.raw.kcal || 0), 0);
    return kt > 0 ? (parts[i].raw.kcal || 0) / kt : 1 / parts.length;
  };
  parts.forEach((p, i) => {
    p.n = {};
    for (const [k, v] of Object.entries(T)) if (typeof v === 'number') p.n[k] = v * share(k, i);
    const lib = LIB.find(l => l.label === p.label);
    p.grams = lib && lib.n.kcal ? lib.g * (p.n.kcal || 0) / lib.n.kcal : null; // portion implied by its final calories
  });
  return parts.filter(p => (p.n.kcal || 0) >= 0.5 || p.n.protein > 0.2);
}
