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
| Open any page | **Every** textarea, text input and rich-text editor on the page is checked as soon as it loads, with no click needed. Fields added later (comment boxes, single-page apps) are picked up automatically. A dashed underline means advice with no automatic fix. |
| Type | Underlines move with your text and are refreshed about 350 ms after you stop typing. |
| Hover over an underline | A card shows the category, a preview of the change, other options, and why it's a problem. Sentence rewrites (passive → active, sentence splits) show the full new sentence with the original struck through below it. |
| Click the preview or another option | The fix is applied using the browser's own editing commands, so **Ctrl/Cmd+Z undoes it**. |
| Click the badge in the corner of the field | A panel lists every suggestion. It also shows a readability score, grade level, word count and detected tone, lets you set audience, tone and spelling variant, and has **Fix all**. |
| Open the **Proofmark editor** (from the popup) | A Word-style page for whole documents: open `.docx`, `.txt` or `.md`, paste from Google Docs, then download `.docx` or `.txt`. |
| Click **Ignore** / **Add to dictionary** | Hides that suggestion for the session, or permanently for a spelling. |

## What it checks

**Grammar** (incl. complex agreement and consistency)
- Verb tenses: *have went → have gone*, *didn't finished → didn't finish*, *should of → should have*, *I have gone yesterday → I went yesterday*
- Subject–verb agreement, including tricky cases: *one of the students are*, *the quality of the products are*, *the number of applicants are*, *the results was*, *each student have*, *here's the results*, *people is*, *John and I was*
- Pronouns: *between you and I*, *Me and him went*, *Us students*, *for John and he*, *the people that helped → who helped*
- **Tense consistency**: within a sentence (*I went to the store and buy milk*) and across a paragraph of past-tense narration
- Determiners, adjectives/adverbs, plural nouns, double negatives

**Sentence structure**
- Fragments, comma splices
- **Dangling modifiers with a rewrite**: *Walking down the street, the trees looked… → While I was walking down the street, …*
- Misplaced modifiers: *I only have two dollars → I have only two dollars*, misplaced *almost*

**Punctuation and mechanics**: commas, apostrophes, direct and indirect speech, capitalization, spacing

**Spelling and word choice**
- Typos, confused words, misused idioms, redundancy, repeated words
- **Consistency across the draft**: US vs UK spelling (*color* and *colour* in one document), and term variants (*email/e-mail*, *online/on-line*)

**Clarity and conciseness** (full-sentence rewrites)
- **Passive voice → active rewrite** for every tense (*is reviewed*, *has been approved*, *will be painted*, *was not signed*, relative clauses like *the essay that was written by Maya → that Maya wrote*). Without a named doer it offers *We… / Someone…* versions. It isn't flagged where passive is normal (academic methods, creative writing) or adjectival (*was really disappointed*).
- **Long sentences are flagged only when they're long for the audience AND have a clean split point**, and the fix splits at that point (*…, and → . …*). Limits: 35 words general, 30 business, 45 academic, 55 creative. Long sentences with no good split are left alone.
- Tangled phrasing: *There are many people who believe → Many people believe*, *It is clear that → Clearly,*, *It was John who called → John called*, nominalizations (*conduct an analysis of → analyze*, *not uncommon → common*)
- Wordy phrases and filler words

**Fluency and engagement**
- Natural phrasing for non-native speakers: collocations (*make homework → do homework*, *do a mistake → make a mistake*), *discuss about*, *I am boring → I am bored*, *would like go*, *look forward to hear*, *must to*, *let me to*, *since three years*, *I have 25 years*, *like very much pizza*, *where is the station* in embedded questions, *an advice*, *in Monday*
- Better word choice: *ran quickly → sprinted*, *very good → excellent*, clichés
- Variety: overused words across the document, runs of short choppy sentences (offers to combine), several sentences in a row starting the same way

**Tone, audience and formatting** (adapts to the Audience and Tone settings)
- *Academic*: informal words (*kind of → somewhat*), absolute claims (*proves → suggests*), first person, contractions, emoji
- *Business*: jargon (*leverage → use*), emoji, greetings
- *Casual*: stiff words (*assistance → help*); fewer formality nags
- *Creative*: no passive, fragment or choppy-sentence warnings
- **Inclusive language**: *chairman → chair*, *his or her → their*, and more
- Formatting: very long paragraphs, list items with inconsistent capitalization or punctuation, sentences starting with a numeral, ALL-CAPS words
- Tone: *Formal* expands contractions and replaces casual words; *Friendly* swaps stiff words; *Persuasive* removes hedges

## Settings (toolbar popup)

- Turn the extension on or off globally, or for the current site only
- Open the Proofmark editor
- Audience: General / Academic / Business / Casual / Creative
- Tone: Neutral / Formal / Friendly / Persuasive
- Spelling variant: Match document / American / British
- Turn each of the seven categories on or off
- Color underlines by category (red only by default)
- **Advanced checks via LanguageTool** (off by default). This sends the text you're editing to `api.languagetool.org` for thousands of extra grammar rules. Its results are merged with the local ones.
- Clear your personal dictionary

## Limits

- Google Docs, Sheets and Slides draw text on a canvas, so no extension can underline it there. Proofmark skips those sites. To check a Google Doc, select all, copy, and paste it into the Proofmark editor.
- Code editors (CodeMirror, Monaco, Ace), password fields, and fields marked `data-gramm="false"` or `data-proofmark="off"` are skipped.
- The local engine is rule-based. It catches common, well-defined errors with few false alarms, but it doesn't fully parse sentences. Turn on LanguageTool for broader coverage.

## Project layout

```
manifest.json            Manifest V3
src/engine/data.js       word lists (typos, confused words, synonyms, antonyms, tone vocab…)
src/engine/data-extra.js collocations, fluency phrases, inclusive/jargon/academic lists, US↔UK spellings
src/engine/morph.js      verb forms (base, past, participle, -ing, 3rd person)
src/engine/engine.js     the checker: check(text, options) → { issues, stats }
src/engine/advanced.js   rewrites (passive, splits, dangling modifiers), agreement, consistency, fluency, audience
src/content/content.js   finds every field on the page, draws underlines, hover card, panel, applies fixes
src/editor/              Word-style document editor (.docx/.txt in and out)
src/background.js        optional LanguageTool requests
src/popup/               settings popup
test/engine.test.js      unit tests (run: node test/engine.test.js)
demo/index.html          sample page with a textarea, a rich-text box and an input
```
