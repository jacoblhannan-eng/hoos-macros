# Proofmark: grammar and style assistant (Chrome extension)

Proofmark underlines problems in any text box as you type. Hover over an underline to see the fix, then click the suggestion to apply it. The checks run on your computer, so your text stays in the browser unless you turn on the optional LanguageTool checks.

## Install (unpacked)

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this `grammar-extension/` folder.
4. Pin Proofmark from the puzzle-piece menu so the settings popup is easy to reach.

To try it right away, open `demo/index.html` through a local server. Chrome only runs extensions on `file://` pages if you allow it in the extension's details.

```bash
python3 -m http.server 8765 --directory grammar-extension/demo
```

## How it works

| What you do | What happens |
|---|---|
| Type in a textarea, text input, or rich-text editor | Problems get a red underline about 350 ms after you stop typing. A dashed underline means advice with no automatic fix. |
| Hover over an underline | A card shows the category, a preview of the change (old text struck through, new text in green), other options, and why it's a problem. |
| Click the preview or another option | The fix is applied using the browser's own editing commands, so **Ctrl/Cmd+Z undoes it**. |
| Click the badge in the corner of the field | A panel lists every suggestion. It also shows a readability score, grade level, word count and detected tone, lets you change your writing goal, and has **Fix all**. |
| Click **Ignore** / **Add to dictionary** | Hides that suggestion for the session, or permanently for a spelling. |

## What it checks

**Grammar and parts of speech**
- Verb tenses: *have went → have gone*, *didn't went → didn't go*, *should of → should have*, *I have gone yesterday → I went yesterday*, *I been → I have been*
- Subject–verb agreement: *he don't*, *she go*, *they was*, *people talks*, *everyone are*, *there is many*, *John and I was*
- Pronouns: *between you and I*, *Me and him went*, *John or myself*, *to who*, *them ones*
- Determiners: *a/an* by sound (*an hour*, *a university*), *less/fewer*, *amount/number*, *much/many*, *this books*, *these kind of*
- Adjectives and adverbs: *real good*, *did good*, *drive careful*, *more better*, *most best*, *badder*
- Nouns: *informations*, *advices*, *childs*, *every days*
- Double negatives: *don't have no*

**Syntax and sentence structure**
- Sentence fragments (*Because I was tired.*, *Such as apples.*), which it offers to join to the sentence before
- Comma splices (*…, however, it rained*, *…long, it was boring*)
- Dangling modifiers (*Walking home, the trees…*) and misplaced *almost*
- Sentence flow: several sentences in a row that start with the same word

**Punctuation and mechanics**
- Commas after introductory words, and before *but/so* when they join two clauses
- Apostrophes: *dont*, *its'*, *your's*, *1990's*
- Direct speech: `"Hello" she said` → `"Hello," she said`, `said "hi"` → `said, "Hi"`, punctuation inside quotes
- Indirect speech: *asked where I was going?*, *asked where was I*, *said me*, mixing a quote into reported speech, shifting the tense back
- Capitalization: sentence starts, *i*, days, months, languages, nationalities
- Spacing and repeated punctuation

**Spelling and word choice**
- About 300 common typos, plus contractions missing their apostrophe
- Commonly confused words: your/you're, its/it's, their/there/they're, then/than, affect/effect, lose/loose, accept/except, whose/who's, breath/breathe, advice/advise…
- Misused idioms (*could care less*, *for all intensive purposes*)
- **Synonyms**: *very good → excellent*, plus alternatives for a word you've just repeated
- **Antonyms**: *not possible → impossible*, *not many → few*
- Redundancy (*free gift*, *past history*) and repeated words (*the the*)

**Style, clarity and tone**
- Readability: flags sentences over 32 words and offers a split point. The panel shows a Flesch score and grade level.
- Conciseness: wordy phrases (*in order to*, *due to the fact that*), filler words, clichés
- Passive voice, with an automatic rewrite for simple sentences (*The cake was eaten by the kids → The kids ate the cake*)
- **Writing goal** (set in the popup or the panel):
  - *Formal*: expands contractions, replaces casual words (*gonna*, *stuff*, *a lot of*), changes sentences that start with *And/But/So*, removes exclamation marks
  - *Friendly*: replaces stiff words (*purchase → buy*, *commence → start*)
  - *Persuasive*: removes hedges (*I think*, *maybe*, *sort of*) and weak phrasing

## Settings (toolbar popup)

- Turn the extension on or off globally, or for the current site only
- Writing goal: Neutral / Formal / Friendly / Persuasive
- Turn each of the five categories on or off
- Color underlines by category (red only by default)
- **Advanced checks via LanguageTool** (off by default). This sends the text you're editing to `api.languagetool.org` for thousands of extra grammar rules. Its results are merged with the local ones.
- Clear your personal dictionary

## Limits

- Google Docs, Sheets and Slides draw text on a canvas, so no extension can underline it there. Proofmark skips those sites.
- Code editors (CodeMirror, Monaco, Ace), password fields, and fields marked `data-gramm="false"` or `data-proofmark="off"` are skipped.
- The local engine is rule-based. It catches common, well-defined errors with few false alarms, but it doesn't fully parse sentences. Turn on LanguageTool for broader coverage.

## Project layout

```
manifest.json            Manifest V3
src/engine/data.js       word lists (typos, confused words, synonyms, antonyms, tone vocab…)
src/engine/engine.js     the checker: check(text, options) → { issues, stats }
src/content/content.js   finds the field, draws underlines, hover card, panel, applies fixes
src/background.js        optional LanguageTool requests
src/popup/               settings popup
test/engine.test.js      unit tests (run: node test/engine.test.js)
demo/index.html          sample page with a textarea, a rich-text box and an input
```
