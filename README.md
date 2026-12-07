# Hoos Macros

A calorie / protein / fiber tracker (Cronometer-style) built around eating at UVA:

- **Dining halls**: Fresh Food Co and O-Hill menus pulled from UVA Dine every morning, with full nutrition per item. The app opens to the meal being served right now.
- **Meal exchanges**: Chick-fil-A, Jamal's Chicken, The Halal Shack, Twisted Tortilla, The Den and Bodega, using UVA Dine's Fall 2026 exchange sheet. Each option is a combo builder (entrée + side + sauces + drink, or build-your-own from today's live menu).
- **Everything else**: USDA FoodData Central and Open Food Facts search, plus barcode scanning with the phone camera and your own saved foods.
- **Targets** worked out from your height, weight, age, activity and goal, with the formulas explained in Settings.
- **Trends**: daily charts, 7-day averages and weekly averages.

Your logs stay on your phone (localStorage). Use *Settings › Export backup* now and then.

## How it runs

| Piece | Where |
|---|---|
| App (static HTML/JS, installable PWA) | GitHub Pages |
| Daily menu pull | GitHub Actions (`.github/workflows/update-and-deploy.yml`), ~4:20am and ~10:35am Eastern |
| Menu data | `data/menus/latest.json` (+ last 21 days) |
| Meal exchange menus + nutrition | `data/exchanges.json` (hand-curated, see below) |
| Standing items UVA Dine doesn't post (soft serve) | `data/extras.json`, shown at every meal |

`scripts/scrape-menus.mjs` opens each location's page on virginia.mydininghub.com in headless Chromium, records the menu data the page loads for every meal period, and writes it to `data/menus/`.

## Setup (one time)

1. **Settings › Pages › Source: GitHub Actions** in this repo.
2. **Actions** tab › *Update menus & deploy* › **Run workflow** (or just push to `main`).
3. Open `https://<your-username>.github.io/<repo>/` in **Safari** on your iPhone › Share › **Add to Home Screen**.
4. In the app: Settings › fill in your profile. Optional: paste a free USDA key from https://fdc.nal.usda.gov/api-key-signup (the built-in demo key only allows a few searches an hour).

## Updating the exchange menus

`data/exchanges.json` holds each exchange option as *slots* (Entrée, Side, Sauces, Drink...), each with items and their nutrition. Sources:
- Options: UVA Dine "Fall 2026 Meal Exchange" sheet (linked from Meal Plans 101).
- Chick-fil-A: chick-fil-a.com nutrition.
- Jamal's & Halal Shack: the nutrition charts on their UVA Dine location pages (updated 8/9/26).
- Twisted Tortilla & Bodega: built from the live UVA Dine menu each day.
- The Den: Denny's nutrition guide could not be downloaded automatically, so each item asks for its numbers once in the app and remembers them. Jamal's "Grilled Cheese" is not on Jamal's chart and works the same way.

When the sheet changes next semester, edit the option names/slots in `data/exchanges.json`.

## Run locally

```
npm install && npx playwright install chromium
npm run scrape      # refresh data/menus
npm run serve       # http://localhost:8080
```

Barcode scanning uses [ZXing](https://github.com/zxing-js/library) (Apache-2.0, `vendor/`).
