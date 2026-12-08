// Everyday whole foods built into the app, so they're found instantly, offline,
// and without using any USDA search quota. Values per 100 g from USDA FoodData
// Central (SR Legacy / Foundation). Portions in grams.
// [name, aliases, per100 {…}, portions [[label, grams], …]]
const F = (kcal, protein, carbs, fat, fiber, sugar, sodium, extra = {}) => ({ kcal, protein, carbs, fat, fiber, sugar, sodium, ...extra });

const LIST = [
  // fruit
  ['Banana, raw', 'bananas', F(89, 1.09, 22.84, 0.33, 2.6, 12.23, 1, { potassium: 358, magnesium: 27, vitC: 8.7, satFat: 0.11 }), [['1 medium (7–8")', 118], ['1 large (8–9")', 136], ['1 small (6–7")', 101], ['1 cup sliced', 150]]],
  ['Apple, raw, with skin', 'apples', F(52, 0.26, 13.81, 0.17, 2.4, 10.39, 1, { potassium: 107, vitC: 4.6 }), [['1 medium', 182], ['1 large', 223], ['1 small', 149], ['1 cup slices', 109]]],
  ['Orange, raw', 'oranges navel', F(47, 0.94, 11.75, 0.12, 2.4, 9.35, 0, { potassium: 181, vitC: 53.2, calcium: 40 }), [['1 medium', 131], ['1 large', 184]]],
  ['Clementine / mandarin, raw', 'clementines cuties mandarins tangerine', F(47, 0.85, 12.02, 0.15, 1.7, 9.18, 1, { potassium: 177, vitC: 48.8 }), [['1 fruit', 74]]],
  ['Strawberries, raw', 'strawberry', F(32, 0.67, 7.68, 0.3, 2, 4.89, 1, { potassium: 153, vitC: 58.8 }), [['1 cup halves', 152], ['1 medium berry', 12]]],
  ['Blueberries, raw', 'blueberry', F(57, 0.74, 14.49, 0.33, 2.4, 9.96, 1, { potassium: 77, vitC: 9.7 }), [['1 cup', 148], ['1/2 cup', 74]]],
  ['Raspberries, raw', 'raspberry', F(52, 1.2, 11.94, 0.65, 6.5, 4.42, 1, { potassium: 151, vitC: 26.2 }), [['1 cup', 123]]],
  ['Grapes, raw', 'grape', F(69, 0.72, 18.1, 0.16, 0.9, 15.48, 2, { potassium: 191, vitC: 3.2 }), [['1 cup', 151], ['10 grapes', 49]]],
  ['Watermelon, raw', 'watermelon', F(30, 0.61, 7.55, 0.15, 0.4, 6.2, 1, { potassium: 112, vitC: 8.1 }), [['1 cup diced', 152], ['1 wedge', 286]]],
  ['Pineapple, raw', 'pineapple', F(50, 0.54, 13.12, 0.12, 1.4, 9.85, 1, { potassium: 109, vitC: 47.8 }), [['1 cup chunks', 165]]],
  ['Mango, raw', 'mangos mangoes', F(60, 0.82, 14.98, 0.38, 1.6, 13.66, 1, { potassium: 168, vitC: 36.4 }), [['1 cup pieces', 165], ['1 whole mango', 336]]],
  ['Pear, raw', 'pears', F(57, 0.36, 15.23, 0.14, 3.1, 9.75, 1, { potassium: 116, vitC: 4.3 }), [['1 medium', 178]]],
  ['Peach, raw', 'peaches', F(39, 0.91, 9.54, 0.25, 1.5, 8.39, 0, { potassium: 190, vitC: 6.6 }), [['1 medium', 150]]],
  ['Kiwi, raw', 'kiwifruit kiwis', F(61, 1.14, 14.66, 0.52, 3, 8.99, 3, { potassium: 312, vitC: 92.7 }), [['1 fruit', 69]]],
  ['Cherries, sweet, raw', 'cherry', F(63, 1.06, 16.01, 0.2, 2.1, 12.82, 0, { potassium: 222, vitC: 7 }), [['1 cup with pits', 138], ['10 cherries', 68]]],
  ['Avocado, raw', 'avocados', F(160, 2, 8.53, 14.66, 6.7, 0.66, 7, { potassium: 485, satFat: 2.13, magnesium: 29 }), [['1/2 avocado', 100], ['1 whole avocado', 201], ['1 cup sliced', 146]]],
  ['Raisins', 'raisin', F(299, 3.07, 79.18, 0.46, 3.7, 59.19, 11, { potassium: 749, iron: 1.88 }), [['1 small box (1.5 oz)', 43], ['1/4 cup', 41]]],
  // vegetables
  ['Carrots, raw', 'carrot baby carrots', F(41, 0.93, 9.58, 0.24, 2.8, 4.74, 69, { potassium: 320, vitA: 835 }), [['1 medium', 61], ['1 baby carrot', 10], ['1 cup chopped', 128]]],
  ['Broccoli, raw', 'broccoli', F(34, 2.82, 6.64, 0.37, 2.6, 1.7, 33, { potassium: 316, vitC: 89.2, calcium: 47 }), [['1 cup chopped', 91]]],
  ['Spinach, raw', 'spinach', F(23, 2.86, 3.63, 0.39, 2.2, 0.42, 79, { potassium: 558, iron: 2.71, vitA: 469, calcium: 99 }), [['1 cup', 30]]],
  ['Cucumber, with peel, raw', 'cucumbers', F(15, 0.65, 3.63, 0.11, 0.5, 1.67, 2, { potassium: 147 }), [['1 cup sliced', 104], ['1/2 cucumber', 150]]],
  ['Tomato, raw', 'tomatoes', F(18, 0.88, 3.89, 0.2, 1.2, 2.63, 5, { potassium: 237, vitC: 13.7 }), [['1 medium', 123], ['1 cherry tomato', 17]]],
  ['Bell pepper, red, raw', 'peppers bell red', F(31, 0.99, 6.03, 0.3, 2.1, 4.2, 4, { potassium: 211, vitC: 127.7 }), [['1 medium', 119], ['1 cup chopped', 149]]],
  ['Celery, raw', 'celery', F(16, 0.69, 2.97, 0.17, 1.6, 1.34, 80, { potassium: 260 }), [['1 stalk', 40]]],
  ['Potato, baked, with skin', 'potatoes', F(93, 2.5, 21.15, 0.13, 2.2, 1.18, 10, { potassium: 535, vitC: 9.6 }), [['1 medium', 173]]],
  ['Sweet potato, baked', 'sweet potatoes yam', F(90, 2.01, 20.71, 0.15, 3.3, 6.48, 36, { potassium: 475, vitA: 961 }), [['1 medium', 114]]],
  // protein, dairy, eggs
  ['Egg, whole, hard-boiled', 'eggs boiled', F(155, 12.58, 1.12, 10.61, 0, 1.12, 124, { satFat: 3.27, chol: 373 }), [['1 large egg', 50]]],
  ['Egg, whole, scrambled', 'eggs scrambled', F(149, 9.99, 1.61, 10.98, 0, 1.39, 145, { satFat: 3.31, chol: 277 }), [['1 large egg', 61], ['1 cup', 220]]],
  ['Chicken breast, roasted, skinless', 'chicken grilled breast', F(165, 31.02, 0, 3.57, 0, 0, 74, { satFat: 1.01, chol: 85 }), [['3 oz', 85], ['4 oz', 113]]],
  ['Ground beef 85% lean, cooked', 'hamburger beef', F(250, 25.93, 0, 15.41, 0, 0, 82, { satFat: 5.88, chol: 88, iron: 2.6 }), [['3 oz', 85], ['4 oz', 113]]],
  ['Salmon, Atlantic, cooked', 'salmon fish', F(206, 22.1, 0, 12.35, 0, 0, 61, { satFat: 2.5, chol: 63 }), [['3 oz', 85], ['1 fillet', 178]]],
  ['Tuna, canned in water, drained', 'tuna can', F(116, 25.51, 0, 0.82, 0, 0, 338, { chol: 30 }), [['3 oz', 85], ['1 can drained', 165]]],
  ['Milk, 2%', 'milk reduced fat', F(50, 3.3, 4.8, 1.98, 0, 5.06, 47, { calcium: 120, satFat: 1.26, potassium: 140 }), [['1 cup', 244]]],
  ['Milk, whole', 'milk', F(61, 3.15, 4.78, 3.25, 0, 5.05, 43, { calcium: 113, satFat: 1.87, potassium: 132 }), [['1 cup', 244]]],
  ['Milk, skim / fat-free', 'milk nonfat', F(34, 3.37, 4.96, 0.08, 0, 5.09, 42, { calcium: 122, potassium: 156 }), [['1 cup', 245]]],
  ['Greek yogurt, plain, nonfat', 'yogurt', F(59, 10.19, 3.6, 0.39, 0, 3.24, 36, { calcium: 110 }), [['1 container (6 oz)', 170], ['1 cup', 245]]],
  ['Cheddar cheese', 'cheese', F(403, 24.9, 1.28, 33.14, 0, 0.52, 621, { calcium: 721, satFat: 18.87 }), [['1 oz / 1 slice', 28]]],
  ['Peanut butter, smooth', 'pb', F(588, 25.09, 19.56, 50.39, 6, 9.22, 459, { satFat: 10.3, potassium: 649 }), [['2 tbsp', 32], ['1 tbsp', 16]]],
  ['Almonds', 'almond nuts', F(579, 21.15, 21.55, 49.93, 12.5, 4.35, 1, { magnesium: 270, calcium: 269 }), [['1 oz (23 nuts)', 28]]],
  // grains & staples
  ['Oats, rolled, dry', 'oatmeal oats', F(379, 13.15, 67.7, 6.52, 10.1, 0.99, 6, { iron: 4.25, magnesium: 138 }), [['1/2 cup dry', 40]]],
  ['White rice, cooked', 'rice', F(130, 2.69, 28.17, 0.28, 0.4, 0.05, 1), [['1 cup', 158], ['1/2 cup', 79]]],
  ['Brown rice, cooked', 'rice', F(112, 2.32, 23.51, 0.83, 1.8, 0.35, 5), [['1 cup', 195]]],
  ['Pasta, cooked', 'spaghetti penne noodles', F(158, 5.8, 30.86, 0.93, 1.8, 0.56, 1), [['1 cup', 140]]],
  ['White bread', 'bread toast', F(266, 7.64, 50.61, 3.29, 2.4, 5.34, 490), [['1 slice', 25]]],
  ['Whole wheat bread', 'bread toast wheat', F(252, 12.45, 42.71, 3.5, 6, 4.41, 450), [['1 slice', 32]]],
  ['Bagel, plain', 'bagels', F(257, 10.02, 50.5, 1.6, 2.2, 5.12, 439), [['1 medium (3.5")', 105]]],
  ['Hummus', 'humus', F(166, 7.9, 14.29, 9.6, 6, 0.27, 379), [['2 tbsp', 30]]],
  ['Honey', 'honey', F(304, 0.3, 82.4, 0, 0.2, 82.12, 4), [['1 tbsp', 21], ['1 tsp', 7]]],
  ['Olive oil', 'oil', F(884, 0, 0, 100, 0, 0, 2, { satFat: 13.81 }), [['1 tbsp', 13.5]]],
  ['Butter, salted', 'butter', F(717, 0.85, 0.06, 81.11, 0, 0.06, 643, { satFat: 51.37, chol: 215 }), [['1 tbsp', 14.2], ['1 pat', 5]]],
  ['Orange juice', 'oj', F(45, 0.7, 10.4, 0.2, 0.2, 8.4, 1, { vitC: 50, potassium: 200 }), [['1 cup (8 fl oz)', 248]]],
];

const words = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
const stem = w => w.replace(/(ies)$/, 'y').replace(/(oes|es|s)$/, m => (m === 'oes' ? 'o' : ''));

export const COMMON = LIST.map(([name, aliases, per100, portions], i) => ({
  id: 'common:' + i, source: 'common', name, brand: '', kind: 'USDA (built in)', per100,
  portions: portions.map(([label, grams]) => ({ label, grams })),
  _words: [...words(name), ...words(aliases)].map(stem),
}));

/** Every query word must start one of the food's words (plural-insensitive). */
export function searchCommon(q) {
  const qs = words(q).map(stem);
  if (!qs.length) return [];
  return COMMON.filter(f => qs.every(w => f._words.some(fw => fw.startsWith(w))));
}
