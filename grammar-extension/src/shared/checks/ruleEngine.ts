/**
 * Tier-0 rule engine: wraps the ported rule set (src/shared/checks/legacy) and converts its output to
 * spec Suggestions. Phase 3 adds the WebAssembly engine alongside it and merges the two.
 */
import './legacy/data.js';
import './legacy/data-extra.js';
import './legacy/morph.js';
import './legacy/engine.js';
import './legacy/advanced.js';
import type { LegacyIssue, LegacyOptions } from './legacy/legacy';
import { CATEGORY_INFO, type Category, type CheckResult, type Suggestion } from './types';
import { getCheck, isCheckEnabled } from './registry';
import type { Settings } from '../settings/schema';
import { fnv1a, paragraphAt } from '../text-model/hash';

/** legacy rule id -> spec check id */
const RULE_TO_CHECK: Record<string, string> = {
  misspelling: 'SPELL_TYPO', 'missing-apostrophe': 'APOSTROPHE', 'decade-apostrophe': 'APOSTROPHE',
  'dialect-consistency': 'CONSIST_SPELLING_VARIANT', 'term-consistency': 'CONSIST_HYPHENATION',
  'then-than': 'CONFUSED_HOMOPHONE', 'than-then': 'CONFUSED_HOMOPHONE',
  'adj-adverb': 'WRONG_WORD_FORM', 'good-well': 'WRONG_WORD_FORM', 'real-really': 'WRONG_WORD_FORM',
  'past-participle': 'VERB_FORM', 'modal-of': 'VERB_FORM', 'base-form': 'VERB_FORM', 'perfect-with-past-time': 'VERB_FORM',
  'missing-have': 'VERB_FORM', aint: 'FORMALITY_MISMATCH', 'modal-to': 'VERB_FORM', 'let-make-to': 'VERB_FORM',
  'misused-phrase': 'MALAPROPISM',
  sva: 'SVA', 'sva-compound': 'SVA', 'sva-plural': 'SVA', 'sva-third-person': 'SVA', 'sva-tricky': 'SVA', 'there-is-plural': 'SVA', 'singular-after-every': 'SVA',
  'subject-pronoun': 'PRONOUN_CASE', 'object-pronoun': 'PRONOUN_CASE', 'pronoun-case': 'PRONOUN_CASE', 'reflexive-object': 'PRONOUN_CASE',
  'reflexive-subject': 'PRONOUN_CASE', 'possessive-pronoun': 'PRONOUN_CASE', 'i-last': 'PRONOUN_CASE', 'who-whom': 'PRONOUN_CASE', 'who-that': 'PRONOUN_CASE',
  'tense-shift': 'TENSE_SHIFT', 'tense-paragraph': 'TENSE_SHIFT', backshift: 'TENSE_SHIFT',
  'a-an': 'ARTICLE_A_AN', 'article-uncountable': 'ARTICLE_MISSING_EXTRA',
  'uncountable-plural': 'NOUN_NUMBER', 'irregular-plural': 'NOUN_NUMBER', 'this-these': 'NOUN_NUMBER', 'these-kind': 'NOUN_NUMBER',
  'many-much': 'NOUN_NUMBER', 'much-many': 'NOUN_NUMBER', 'less-fewer': 'NOUN_NUMBER', 'amount-number': 'NOUN_NUMBER', 'them-those': 'NOUN_NUMBER',
  'prep-time': 'PREPOSITION', 'since-for': 'PREPOSITION',
  'double-negative': 'DOUBLE_NEGATIVE',
  'double-comparative': 'COMPARATIVE', 'double-superlative': 'COMPARATIVE', 'irregular-comparative': 'COMPARATIVE',
  'dangling-modifier': 'MODIFIER_PLACEMENT', 'misplaced-modifier': 'MODIFIER_PLACEMENT', 'misplaced-only': 'MODIFIER_PLACEMENT',
  'fragment-subordinate': 'FRAGMENT', 'fragment-example': 'FRAGMENT',
  'comma-splice': 'COMMA_SPLICE', 'comma-splice-adverb': 'COMMA_SPLICE',
  'indirect-word-order': 'WORD_ORDER', 'embedded-question': 'WORD_ORDER', 'very-much-order': 'WORD_ORDER',
  'repeated-word': 'REPEATED_WORD', 'intro-comma': 'COMMA_INTRO', 'compound-comma': 'COMMA_COMPOUND',
  'punct-inside-quotes': 'QUOTE_PUNCT', 'speech-comma-before': 'QUOTE_PUNCT', 'speech-comma-inside': 'QUOTE_PUNCT', 'speech-capital': 'QUOTE_PUNCT',
  'mixed-speech': 'QUOTE_PUNCT', 'indirect-question': 'QUOTE_PUNCT',
  'sentence-capital': 'CAP_SENTENCE_START', 'lowercase-i': 'CAP_I', 'proper-noun': 'CAP_PROPER',
  'double-space': 'TYPO_SPACING', 'space-after-punct': 'TYPO_SPACING', 'space-before-punct': 'TYPO_SPACING', 'repeated-punct': 'TYPO_SPACING',
  'numeral-start': 'NUMBERS',
  wordy: 'WORDY_PHRASE', 'filler-word': 'WORDY_PHRASE', 'plain-language': 'WORDY_PHRASE', 'not-antonym': 'WORDY_PHRASE',
  redundant: 'REDUNDANCY', 'passive-voice': 'PASSIVE_VOICE',
  nominalization: 'NOMINALIZATION', 'it-is-adj-that': 'EXPLETIVE_OPENER', 'cleft-rewrite': 'EXPLETIVE_OPENER', 'there-is-rewrite': 'EXPLETIVE_OPENER',
  'very-adjective': 'INTENSIFIERS_HEDGES', 'long-sentence': 'HARD_TO_READ', 'business-jargon': 'JARGON',
  'list-case': 'FORMATTING', 'list-punct': 'FORMATTING', 'long-paragraph': 'FORMATTING', 'all-caps': 'FORMATTING',
  'overused-word': 'OVERUSED_WORD', 'word-repetition': 'REPETITION', 'repetitive-openings': 'REPETITIVE_STARTS', choppy: 'SENTENCE_VARIETY',
  'strong-verb': 'WEAK_VERB_ADVERB', cliche: 'CLICHE',
  'formal-contraction': 'FORMALITY_MISMATCH', 'formal-informal-word': 'FORMALITY_MISMATCH', 'formal-start-conjunction': 'FORMALITY_MISMATCH',
  'friendly-formal-word': 'FORMALITY_MISMATCH', 'friendly-greeting': 'FORMALITY_MISMATCH', 'business-greeting': 'FORMALITY_MISMATCH', emoji: 'FORMALITY_MISMATCH',
  'academic-informal': 'FORMALITY_MISMATCH', 'academic-first-person': 'FORMALITY_MISMATCH', 'academic-absolute': 'CONFIDENCE',
  'persuasive-hedge': 'CONFIDENCE', 'persuasive-weak': 'CONFIDENCE',
  inclusive: 'INCLUSIVE_LANGUAGE', 'formal-exclamation': 'EXCLAMATION_OVERUSE',
  collocation: 'COLLOCATION', fluency: 'UNNATURAL_PHRASING', 'ed-ing-adjective': 'UNNATURAL_PHRASING', 'would-like-to': 'VERB_FORM',
  'look-forward-ing': 'VERB_FORM', 'age-have': 'UNNATURAL_PHRASING', 'suggest-that': 'UNNATURAL_PHRASING', 'said-told': 'UNNATURAL_PHRASING', 'told-said': 'UNNATURAL_PHRASING'
};

export function checkIdForRule(rule: string): string {
  if (RULE_TO_CHECK[rule]) return RULE_TO_CHECK[rule];
  if (rule.startsWith('confused-')) return 'CONFUSED_HOMOPHONE';
  return rule.toUpperCase().replace(/-/g, '_');
}

const LEGACY_CATEGORY: Record<string, Category> = {
  grammar: 'correctness', syntax: 'correctness', punctuation: 'correctness', spelling: 'correctness',
  clarity: 'clarity', engagement: 'engagement', delivery: 'delivery'
};

/** Map spec goals to the options the rule set understands. */
export function legacyOptions(s: Settings, multiline: boolean): LegacyOptions {
  const g = s.goals;
  const tone: LegacyOptions['tone'] = g.formality === 'formal' ? 'formal' : g.formality === 'informal' ? 'friendly' : g.intent === 'convince' ? 'persuasive' : 'neutral';
  const domain: LegacyOptions['domain'] = g.domain === 'email' ? 'business' : g.domain;
  const v = s.languageVariant;
  const dialect: LegacyOptions['dialect'] = v === 'us' ? 'us' : v === 'uk' || v === 'au' ? 'uk' : 'auto';
  return { tone, domain, dialect, multiline };
}

/** Sites where chat conventions apply (spec §5.5). */
const CHAT_HOSTS = /(^|\.)(slack\.com|discord\.com|x\.com|twitter\.com|teams\.microsoft\.com|web\.whatsapp\.com|messenger\.com|telegram\.org)$/;
const CHAT_OFF = new Set(['END_PUNCT', 'FRAGMENT', 'CAP_SENTENCE_START']);

export interface RunOptions {
  multiline: boolean;
  host: string;
  dictionary: readonly string[];
  /** dismissal keys (see dismissalKey) */
  dismissed: ReadonlySet<string>;
  /** check ids suppressed on this host after repeated dismissals */
  suppressed: ReadonlySet<string>;
}

export function dismissalKey(s: Pick<Suggestion, 'checkId' | 'original' | 'paragraphHash'>): string {
  return `${s.checkId}|${s.original.toLowerCase()}|${s.paragraphHash}`;
}

const MAX_SOFT_PER_SENTENCE = 2;

export function runRules(text: string, settings: Settings, opts: RunOptions): CheckResult {
  const engine = globalThis.GrammarEngine;
  if (!engine || !text.trim()) return { suggestions: [], stats: null };
  const res = engine.check(text, { ...legacyOptions(settings, opts.multiline), dictionary: [...opts.dictionary] });
  const chat = CHAT_HOSTS.test(opts.host);
  const paraHash = new Map<number, string>();
  const hashFor = (offset: number): string => {
    const p = paragraphAt(text, offset);
    let h = paraHash.get(p.start);
    if (!h) { h = fnv1a(text.slice(p.start, p.end)); paraHash.set(p.start, h); }
    return h;
  };

  const out: Suggestion[] = [];
  for (const i of res.issues) {
    const s = toSuggestion(i, hashFor(i.start));
    if (!settings.categories[s.category]) continue;
    if (!isCheckEnabled(s.checkId, settings.checks)) continue;
    if (chat && CHAT_OFF.has(s.checkId)) continue;
    if (opts.suppressed.has(s.checkId)) continue;
    if (opts.dismissed.has(dismissalKey(s))) continue;
    if (insideLongQuote(text, s) && s.checkId !== 'SPELL_TYPO') continue;
    out.push(s);
  }
  return { suggestions: limitPerSentence(text, out), stats: res.stats };
}

function toSuggestion(i: LegacyIssue, paragraphHash: string): Suggestion {
  const checkId = checkIdForRule(i.rule);
  const reg = getCheck(checkId);
  const category: Category = reg?.category ?? LEGACY_CATEGORY[i.category] ?? 'correctness';
  const s: Suggestion = {
    id: i.id,
    checkId,
    category,
    tier: reg?.tier ?? 0,
    start: i.start,
    end: i.end,
    fixStart: i.fixStart,
    fixEnd: i.fixEnd,
    original: i.original,
    replacements: i.replacements,
    title: i.title,
    explanation: i.message ?? '',
    confidence: category === 'correctness' ? 0.9 : 0.75,
    paragraphHash
  };
  if (i.sub) s.label = i.sub;
  if (i.ctxStart !== undefined && i.ctxEnd !== undefined) { s.contextStart = i.ctxStart; s.contextEnd = i.ctxEnd; }
  return s;
}

/** spec §5.5: don't nag inside long quotations the writer clearly copied */
function insideLongQuote(text: string, s: Suggestion): boolean {
  const before = text.lastIndexOf('"', s.start - 1);
  const curlyBefore = text.lastIndexOf('“', s.start - 1);
  const open = Math.max(before, curlyBefore);
  if (open < 0) return false;
  const close = text.slice(open + 1).search(/["”]/);
  if (close < 0) return false;
  const closeAt = open + 1 + close;
  if (closeAt < s.end) return false;
  // count quotes before `open`: an even number means `open` really opens a quote
  const prior = (text.slice(0, open).match(/["“”]/g) ?? []).length;
  if (prior % 2 !== 0) return false;
  return text.slice(open + 1, closeAt).trim().split(/\s+/).length > 8;
}

/** spec §5.5: at most two non-correctness underlines per sentence, highest priority kept */
function limitPerSentence(text: string, list: Suggestion[]): Suggestion[] {
  const bounds = sentenceStarts(text);
  const groups = new Map<number, Suggestion[]>();
  const keep: Suggestion[] = [];
  for (const s of list) {
    if (s.category === 'correctness' || s.category === 'consistency') { keep.push(s); continue; }
    const key = sentenceIndex(bounds, s.start);
    const g = groups.get(key) ?? [];
    g.push(s);
    groups.set(key, g);
  }
  for (const g of groups.values()) {
    g.sort((a, b) => CATEGORY_INFO[a.category].priority - CATEGORY_INFO[b.category].priority || b.confidence - a.confidence || (a.end - a.start) - (b.end - b.start));
    keep.push(...g.slice(0, MAX_SOFT_PER_SENTENCE));
  }
  return keep.sort((a, b) => a.start - b.start);
}

function sentenceStarts(text: string): number[] {
  const starts: number[] = [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    for (const seg of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)) starts.push(seg.index);
  } else {
    starts.push(0);
    const re = /[.!?]+["')\]]*\s+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) starts.push(m.index + m[0].length);
  }
  return starts;
}

function sentenceIndex(starts: number[], offset: number): number {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((starts[mid] ?? 0) <= offset) lo = mid; else hi = mid - 1;
  }
  return lo;
}
