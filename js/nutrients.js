// Nutrient definitions, target math and helpers.

export const NUTRIENTS = [
  { key: 'kcal', label: 'Calories', unit: 'kcal', kind: 'target', group: 'main' },
  { key: 'protein', label: 'Protein', unit: 'g', kind: 'goal', group: 'main' },
  { key: 'fiber', label: 'Fiber', unit: 'g', kind: 'goal', group: 'main' },
  { key: 'carbs', label: 'Carbs', unit: 'g', kind: 'target', group: 'macro' },
  { key: 'fat', label: 'Fat', unit: 'g', kind: 'target', group: 'macro' },
  { key: 'sugar', label: 'Sugars (total)', unit: 'g', kind: 'info', group: 'macro' },
  { key: 'addedSugar', label: 'Added sugars', unit: 'g', kind: 'limit', group: 'macro' },
  { key: 'sodium', label: 'Sodium', unit: 'mg', kind: 'limit', group: 'macro' },
  { key: 'satFat', label: 'Saturated fat', unit: 'g', kind: 'limit', group: 'macro' },
  { key: 'chol', label: 'Cholesterol', unit: 'mg', kind: 'info', group: 'micro' },
  { key: 'potassium', label: 'Potassium', unit: 'mg', kind: 'goal', group: 'micro' },
  { key: 'calcium', label: 'Calcium', unit: 'mg', kind: 'goal', group: 'micro' },
  { key: 'iron', label: 'Iron', unit: 'mg', kind: 'goal', group: 'micro' },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg', kind: 'goal', group: 'micro' },
  { key: 'zinc', label: 'Zinc', unit: 'mg', kind: 'goal', group: 'micro' },
  { key: 'vitA', label: 'Vitamin A', unit: 'µg', kind: 'goal', group: 'micro' },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', kind: 'goal', group: 'micro' },
  { key: 'vitD', label: 'Vitamin D', unit: 'µg', kind: 'goal', group: 'micro' },
  { key: 'b12', label: 'Vitamin B12', unit: 'µg', kind: 'goal', group: 'micro' },
  { key: 'folate', label: 'Folate', unit: 'µg', kind: 'goal', group: 'micro' },
];
export const BY_KEY = Object.fromEntries(NUTRIENTS.map(n => [n.key, n]));

export const ACTIVITY = [
  { value: 1.2, label: 'Sedentary', hint: 'Mostly sitting, little walking' },
  { value: 1.375, label: 'Lightly active', hint: 'Walking around Grounds, light exercise 1–3×/wk' },
  { value: 1.55, label: 'Moderately active', hint: 'Exercise 3–5×/wk' },
  { value: 1.725, label: 'Very active', hint: 'Hard training 6–7×/wk' },
  { value: 1.9, label: 'Athlete', hint: 'Twice-a-day training or a physical job' },
];
export const GOALS = [
  { value: 'cut', label: 'Lose fat', kcal: -500, proteinPerKg: 2.0, hint: '≈ 1 lb/week' },
  { value: 'slowcut', label: 'Lose slowly', kcal: -250, proteinPerKg: 1.8, hint: '≈ ½ lb/week' },
  { value: 'maintain', label: 'Maintain', kcal: 0, proteinPerKg: 1.6, hint: 'Hold weight' },
  { value: 'leanbulk', label: 'Lean bulk', kcal: 250, proteinPerKg: 1.8, hint: '≈ ½ lb/week' },
  { value: 'bulk', label: 'Bulk', kcal: 500, proteinPerKg: 1.8, hint: '≈ 1 lb/week' },
];

// Recommended Dietary Allowances / Adequate Intakes (NIH ODS), by sex and age band.
function microTargets(sex, age) {
  const m = sex !== 'female';
  const teen = age < 19;
  const over30 = age > 30;
  return {
    potassium: teen ? (m ? 3000 : 2300) : (m ? 3400 : 2600),
    calcium: teen ? 1300 : 1000,
    iron: teen ? (m ? 11 : 15) : (m ? 8 : 18),
    magnesium: teen ? (m ? 410 : 360) : over30 ? (m ? 420 : 320) : (m ? 400 : 310),
    zinc: teen ? (m ? 11 : 9) : (m ? 11 : 8),
    vitA: m ? 900 : 700,
    vitC: teen ? (m ? 75 : 65) : (m ? 90 : 75),
    vitD: 15,
    b12: 2.4,
    folate: 400,
  };
}

// Every number the target screen explains comes out of this one function.
export function computeTargets(profile) {
  const p = profile || {};
  const kg = p.weightKg || 70, cm = p.heightCm || 175, age = p.age || 20;
  const female = p.sex === 'female';
  const bmr = 10 * kg + 6.25 * cm - 5 * age + (female ? -161 : 5);
  const act = p.activity || 1.55;
  const tdee = bmr * act;
  const goal = GOALS.find(g => g.value === p.goal) || GOALS[2];
  const kcal = Math.round((tdee + goal.kcal) / 10) * 10;
  const protein = Math.round(kg * goal.proteinPerKg);
  const fat = Math.round(Math.max((kcal * 0.28) / 9, kg * 0.6));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((kcal / 1000) * 14);
  const t = {
    kcal, protein, fat, carbs, fiber,
    addedSugar: Math.round((kcal * 0.10) / 4),
    satFat: Math.round((kcal * 0.10) / 9),
    sodium: 2300,
    ...microTargets(p.sex, age),
  };
  const steps = { bmr, act, tdee, goal, kg, cm, age, female };
  return { targets: t, steps };
}

export function effectiveTargets(state) {
  const { targets } = computeTargets(state.profile);
  return { ...targets, ...(state.targetOverrides || {}) };
}

export function scale(n, q) {
  const out = {};
  for (const [k, v] of Object.entries(n || {})) if (typeof v === 'number') out[k] = v * q;
  return out;
}
export function add(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {})) if (typeof v === 'number') out[k] = (out[k] || 0) + v;
  return out;
}
// Totals plus, per nutrient, how many entries actually reported it.
export function totals(entries) {
  let sum = {}; const reported = {};
  for (const e of entries) {
    const n = scale(e.n, e.qty ?? 1);
    sum = add(sum, n);
    for (const k of Object.keys(e.n || {})) reported[k] = (reported[k] || 0) + 1;
  }
  return { sum, reported, count: entries.length };
}

export function fmt(v, key) {
  if (v == null || Number.isNaN(v)) return '–';
  const unit = BY_KEY[key]?.unit;
  if (key === 'kcal') return Math.round(v).toLocaleString();
  if (unit === 'mg' || unit === 'µg') return v >= 10 ? Math.round(v).toLocaleString() : v.toFixed(1);
  return v >= 10 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString();
}
export const unit = key => BY_KEY[key]?.unit || '';

// Imperial helpers for the profile form.
export const lbToKg = lb => lb * 0.45359237;
export const kgToLb = kg => kg / 0.45359237;
export const inToCm = i => i * 2.54;
export const cmToIn = cm => cm / 2.54;
