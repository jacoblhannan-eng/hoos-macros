/**
 * Check catalog (spec §4). Every check is one entry so it can be toggled on its own.
 * `implementedBy` says which engine provides it today; 'planned' checks are wired up in later phases.
 */
import type { Category, Tier } from './types';

export type Engine = 'rules' | 'planned';

export interface CheckPlugin {
  id: string;
  name: string;
  category: Category;
  tier: Tier;
  enabledByDefault: boolean;
  premium: boolean;
  implementedBy: Engine;
}

type Row = [id: string, name: string, category: Category, tier: Tier, implementedBy: Engine, enabledByDefault?: boolean, premium?: boolean];

const ROWS: Row[] = [
  // 4.1 correctness
  ['SPELL_TYPO', 'Spelling', 'correctness', 0, 'rules'],
  ['SPELL_VARIANT', 'Spelling variant (US/UK)', 'correctness', 0, 'planned'],
  ['SPELL_PROPER_NOUN', 'Misspelled names', 'correctness', 1, 'planned'],
  ['CONFUSED_HOMOPHONE', 'Confused words', 'correctness', 1, 'rules'],
  ['WRONG_WORD_FORM', 'Wrong word form', 'correctness', 1, 'rules'],
  ['MALAPROPISM', 'Misused phrases', 'correctness', 2, 'rules'],
  ['FALSE_FRIENDS', 'False friends', 'correctness', 2, 'planned', false],
  ['SVA', 'Subject–verb agreement', 'correctness', 1, 'rules'],
  ['PRONOUN_AGREEMENT', 'Pronoun agreement', 'correctness', 2, 'planned'],
  ['PRONOUN_CASE', 'Pronoun case', 'correctness', 1, 'rules'],
  ['VERB_FORM', 'Verb forms', 'correctness', 1, 'rules'],
  ['TENSE_SHIFT', 'Tense shifts', 'correctness', 2, 'rules'],
  ['ARTICLE_A_AN', 'a / an', 'correctness', 0, 'rules'],
  ['ARTICLE_MISSING_EXTRA', 'Missing or extra articles', 'correctness', 2, 'rules'],
  ['NOUN_NUMBER', 'Noun number', 'correctness', 1, 'rules'],
  ['PREPOSITION', 'Prepositions', 'correctness', 2, 'rules'],
  ['DOUBLE_NEGATIVE', 'Double negatives', 'correctness', 1, 'rules'],
  ['COMPARATIVE', 'Comparatives', 'correctness', 1, 'rules'],
  ['MODIFIER_PLACEMENT', 'Modifier placement', 'correctness', 2, 'rules'],
  ['PARALLELISM', 'Parallel structure', 'correctness', 2, 'planned'],
  ['FRAGMENT', 'Sentence fragments', 'correctness', 1, 'rules'],
  ['COMMA_SPLICE', 'Run-ons and comma splices', 'correctness', 1, 'rules'],
  ['WORD_ORDER', 'Word order', 'correctness', 2, 'rules'],
  ['MISSING_WORD', 'Missing or extra words', 'correctness', 2, 'planned'],
  ['REPEATED_WORD', 'Repeated words', 'correctness', 0, 'rules'],
  ['COMMA_INTRO', 'Comma after introductions', 'correctness', 1, 'rules'],
  ['COMMA_COMPOUND', 'Comma in compound sentences', 'correctness', 1, 'rules'],
  ['COMMA_UNNECESSARY', 'Unnecessary commas', 'correctness', 1, 'planned'],
  ['COMMA_SERIAL', 'Serial (Oxford) comma', 'correctness', 0, 'planned', false],
  ['APOSTROPHE', 'Apostrophes', 'correctness', 1, 'rules'],
  ['QUOTE_PUNCT', 'Quotes and speech', 'correctness', 0, 'rules'],
  ['SEMICOLON_COLON', 'Semicolons and colons', 'correctness', 1, 'planned'],
  ['HYPHEN_COMPOUND', 'Hyphenated compounds', 'correctness', 1, 'planned'],
  ['END_PUNCT', 'End punctuation', 'correctness', 0, 'planned'],
  ['UNPAIRED', 'Unmatched brackets and quotes', 'correctness', 0, 'planned'],
  ['CAP_SENTENCE_START', 'Sentence capitals', 'correctness', 0, 'rules'],
  ['CAP_I', 'Capital "I"', 'correctness', 0, 'rules'],
  ['CAP_PROPER', 'Proper nouns', 'correctness', 1, 'rules'],
  ['TYPO_SPACING', 'Spacing and repeated punctuation', 'correctness', 0, 'rules'],
  ['NUMBERS', 'Numbers', 'correctness', 0, 'rules'],
  // 4.2 clarity
  ['WORDY_PHRASE', 'Wordy phrases', 'clarity', 0, 'rules'],
  ['REDUNDANCY', 'Redundancy', 'clarity', 0, 'rules'],
  ['PASSIVE_VOICE', 'Passive voice', 'clarity', 1, 'rules'],
  ['NOMINALIZATION', 'Nominalizations', 'clarity', 0, 'rules'],
  ['INTENSIFIERS_HEDGES', 'Intensifiers', 'clarity', 0, 'rules'],
  ['EXPLETIVE_OPENER', '"There are… who" openers', 'clarity', 0, 'rules'],
  ['HARD_TO_READ', 'Hard-to-read sentences', 'clarity', 0, 'rules'],
  ['UNCLEAR_ANTECEDENT', 'Unclear "this/it/they"', 'clarity', 2, 'planned'],
  ['JARGON', 'Jargon', 'clarity', 0, 'rules'],
  ['MISSING_TRANSITION', 'Missing transitions', 'clarity', 3, 'planned', true, true],
  ['FULL_SENTENCE_REWRITE', 'Full-sentence rewrites', 'clarity', 3, 'planned', true, true],
  ['FORMATTING', 'Formatting', 'clarity', 3, 'rules'],
  // 4.3 engagement
  ['OVERUSED_WORD', 'Overused words', 'engagement', 0, 'rules'],
  ['REPETITION', 'Repetition', 'engagement', 0, 'rules'],
  ['VAGUE_WORD', 'Vague words', 'engagement', 0, 'planned'],
  ['REPETITIVE_STARTS', 'Repetitive sentence starts', 'engagement', 0, 'rules'],
  ['SENTENCE_VARIETY', 'Sentence variety', 'engagement', 0, 'rules'],
  ['WEAK_VERB_ADVERB', 'Weak verb + adverb', 'engagement', 0, 'rules'],
  ['CLICHE', 'Clichés', 'engagement', 0, 'rules'],
  ['SYNONYMS', 'Synonyms on demand', 'engagement', 3, 'planned', true, true],
  // 4.4 delivery
  ['TONE_DETECT', 'Tone detection', 'delivery', 3, 'planned', true, true],
  ['FORMALITY_MISMATCH', 'Formality', 'delivery', 0, 'rules'],
  ['CONFIDENCE', 'Confidence', 'delivery', 0, 'rules'],
  ['POLITENESS_BLUNTNESS', 'Politeness', 'delivery', 3, 'planned', true, true],
  ['NEGATIVE_FRAMING', 'Negative framing', 'delivery', 3, 'planned', true, true],
  ['INCLUSIVE_LANGUAGE', 'Inclusive language', 'delivery', 0, 'rules'],
  ['DELICATE_TEXT', 'Sensitive topics', 'delivery', 3, 'planned', true, true],
  ['EXCLAMATION_OVERUSE', 'Exclamation marks', 'delivery', 0, 'rules'],
  ['EMAIL_STRUCTURE', 'Email structure', 'delivery', 3, 'planned', true, true],
  // 4.5 consistency
  ['CONSIST_SPELLING_VARIANT', 'US/UK spelling mix', 'consistency', 0, 'rules'],
  ['CONSIST_CAPITALIZATION', 'Capitalization', 'consistency', 0, 'planned'],
  ['CONSIST_HYPHENATION', 'Hyphenation and term variants', 'consistency', 0, 'rules'],
  ['CONSIST_NUMBERS', 'Number formats', 'consistency', 0, 'planned'],
  ['CONSIST_DATES_TIMES', 'Dates and times', 'consistency', 0, 'planned'],
  ['CONSIST_SERIAL_COMMA', 'Serial comma', 'consistency', 0, 'planned'],
  ['CONSIST_QUOTES', 'Curly vs straight quotes', 'consistency', 0, 'planned'],
  ['CONSIST_DASHES', 'Dashes', 'consistency', 0, 'planned'],
  ['CONSIST_ABBREVIATIONS', 'Abbreviations', 'consistency', 0, 'planned'],
  // 4.6 fluency
  ['UNNATURAL_PHRASING', 'Unnatural phrasing', 'engagement', 2, 'rules'],
  ['IDIOM_MISUSE', 'Idiom misuse', 'engagement', 2, 'planned'],
  ['COLLOCATION', 'Word pairings', 'engagement', 1, 'rules']
];

export const CHECKS: readonly CheckPlugin[] = ROWS.map(([id, name, category, tier, implementedBy, enabledByDefault = true, premium = false]) => ({
  id, name, category, tier, implementedBy, enabledByDefault, premium
}));

const BY_ID = new Map(CHECKS.map((c) => [c.id, c]));

export function getCheck(id: string): CheckPlugin | undefined {
  return BY_ID.get(id);
}

export function isCheckEnabled(id: string, overrides: Record<string, boolean>): boolean {
  const o = overrides[id];
  if (o !== undefined) return o;
  return BY_ID.get(id)?.enabledByDefault ?? true;
}
