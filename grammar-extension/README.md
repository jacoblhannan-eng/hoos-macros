# Proofmark: writing assistant (Chrome extension)

Proofmark checks every text box on a page as soon as it loads and underlines what could be better, color-coded by category. Hover an underline to preview the fix, click to accept.

This is version 3, a rebuild in TypeScript following the phased spec (Manifest V3, Vite, React, Shadow DOM, zod-typed messaging). **Phase 1 (scaffold) is done**, with the Proofmark 2 rule engine ported in as the interim local checker so the extension stays fully usable.

## Install

No build tools needed: the built extension is committed in `dist/`.

1. Download the branch ZIP and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. If an older Proofmark is installed, remove it.
4. Click **Load unpacked** and choose the **`grammar-extension/dist`** folder. (Not `grammar-extension` itself.)

## Using it

| Action | Result |
|---|---|
| Open any page | Every textarea, text input and rich-text editor is checked on load. Fields added later are picked up within about 2 s. |
| Hover an underline | Card with the category, a preview (sentence rewrites show the full new sentence), and **Accept / Dismiss / Add to dictionary**. |
| Click an underline | Pins the card. **Enter** accepts, **Tab / Shift+Tab** moves between suggestions, **Esc** closes. |
| Click the badge in the field's corner | Panel with suggestions grouped by category, **Accept all** per category, readability, word count, tone, and domain/formality. |
| Dismiss the same kind of suggestion 3 times on a site | That check is turned off for that site ("We'll show fewer of these"). |
| Toolbar popup | On/off, per-site switch, domain and formality, local-only mode, **Open editor**, **All settings**. |
| Settings page | Writing goals (audience, formality, domain, intent), English variant, non-native mode, the six categories, every individual check, personal dictionary, dismissals, site overrides, performance overlay. |
| Editor page | Word-style page: open `.docx/.txt/.md`, paste from Google Docs, download `.docx/.txt`. |

Underline colors: red = correctness, blue = clarity, green = engagement, purple = delivery, orange = consistency. A dashed underline is advice with no automatic fix.

## Privacy

- Never reads password, email, phone, payment-card (`cc-*`) or one-time-code fields, or payment iframes.
- Banking, payment and health-portal sites are off by default (turn a site on from the popup).
- Everything runs on your computer today. **Local only** keeps it that way once server-side checks exist.
- Dictionary and dismissals are stored in the extension's IndexedDB; settings in `chrome.storage.sync`.
- Google Docs draws text on a canvas, so no extension can underline it. Copy the document into the Proofmark editor instead.

## Development

```bash
npm install
npm run build      # typecheck + build into dist/
npm test           # unit tests (Vitest)
npm run e2e        # loads dist/ into Chromium and drives test/playground
```

```
manifest.config.ts            Manifest V3 (built by @crxjs/vite-plugin)
src/content/                  field detection, adapters, overlay, card, badge, panel, perf overlay
src/background/               service worker: zod-validated message router, IndexedDB
src/popup/  src/options/      React pages
src/editor/                   document editor (.docx reader/writer)
src/shared/checks/            suggestion schema, check registry (spec §4), rule engine adapter
src/shared/checks/legacy/     the ported Proofmark 2 rule set (JavaScript)
src/shared/settings/          zod settings schema, storage, migration from v2
src/shared/messaging/         typed message contracts
test/unit/                    Vitest: rules (184 golden cases), settings, messaging, registry, preview, privacy, docx, text model
test/e2e/run.mjs              Playwright end-to-end run
test/playground/              textarea, input, contenteditable, iframe, scroll container, late-added field, sensitive fields, 10k-word doc
```

## Status

**Phase 1, done:** build, typed messaging, field detection (load scan + focus attach + idle rescan), badge, settings, playground, plus the interim rule engine, cards, dismissals, dictionary and the performance overlay.

**Measured on the playground, headless:**
- About 4.4 ms median added per keystroke in the 10k-word document (spec target: under 4 ms).
- A full re-check of that document takes about 75 ms, but it waits for a pause in typing.

Incremental per-paragraph checking (Phase 2) is the fix for both.

**Not yet:**
- Rendering, checking and AI:
  - Phase 2: the transform-based overlay and per-paragraph hashing.
  - Phase 3: the WebAssembly engine.
  - Phases 4–5: the LanguageTool server and the LLM tiers.
  - Phases 6–7: the sidebar and AI features.
  - Phase 8: style guides.
- Playground editors: ProseMirror and Quill.js aren't in it yet (they need to be vendored).
- The options page lists checks marked "coming in a later version" so you can see the full catalog.
