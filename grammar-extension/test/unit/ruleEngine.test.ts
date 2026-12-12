import { describe, expect, it } from 'vitest';
import { dismissalKey, legacyOptions, runRules, type RunOptions } from '../../src/shared/checks/ruleEngine';
import { DEFAULT_SETTINGS, parseSettings } from '../../src/shared/settings/schema';

const base: RunOptions = { multiline: true, host: 'example.com', dictionary: [], dismissed: new Set(), suppressed: new Set() };
const run = (text: string, s = DEFAULT_SETTINGS, o: Partial<RunOptions> = {}) => runRules(text, s, { ...base, ...o }).suggestions;

describe('rule engine adapter', () => {
  it('produces spec suggestions with categories and check ids', () => {
    const [sg] = run('He don\'t like it.');
    expect(sg).toMatchObject({ checkId: 'SVA', category: 'correctness', tier: 1, original: "don't", replacements: ["doesn't"] });
    expect(sg?.paragraphHash).toMatch(/^[0-9a-f]{8}$/);
  });
  it('maps passive voice to clarity with a full rewrite', () => {
    const sg = run('The cake was eaten by the kids.').find((s) => s.checkId === 'PASSIVE_VOICE');
    expect(sg?.category).toBe('clarity');
    expect(sg?.replacements[0]).toBe('The kids ate the cake');
  });
  it('maps US/UK mixing to consistency', () => {
    const list = run('My favorite color is blue. I also like the colour green and the color red.');
    expect(list.find((s) => s.checkId === 'CONSIST_SPELLING_VARIANT')?.category).toBe('consistency');
  });
  it('honors category and check toggles', () => {
    const text = 'He don\'t like it. In order to win, we train.';
    expect(run(text).map((s) => s.checkId)).toEqual(expect.arrayContaining(['SVA', 'WORDY_PHRASE']));
    const noClarity = parseSettings({ ...DEFAULT_SETTINGS, categories: { ...DEFAULT_SETTINGS.categories, clarity: false } });
    expect(run(text, noClarity).map((s) => s.checkId)).toEqual(['SVA']);
    const noSva = parseSettings({ ...DEFAULT_SETTINGS, checks: { SVA: false } });
    expect(run(text, noSva).map((s) => s.checkId)).toEqual(['WORDY_PHRASE']);
  });
  it('skips dismissed suggestions and suppressed checks', () => {
    const [sg] = run('He don\'t like it.');
    if (!sg) throw new Error('expected a suggestion');
    expect(run('He don\'t like it.', DEFAULT_SETTINGS, { dismissed: new Set([dismissalKey(sg)]) })).toEqual([]);
    expect(run('He don\'t like it.', DEFAULT_SETTINGS, { suppressed: new Set(['SVA']) })).toEqual([]);
  });
  it('uses the personal dictionary', () => {
    expect(run('I recieved it.').some((s) => s.checkId === 'SPELL_TYPO')).toBe(true);
    expect(run('I recieved it.', DEFAULT_SETTINGS, { dictionary: ['recieved'] }).some((s) => s.checkId === 'SPELL_TYPO')).toBe(false);
  });
  it('relaxes sentence-start rules on chat sites', () => {
    expect(run('ok see you there. sounds good').some((s) => s.checkId === 'CAP_SENTENCE_START')).toBe(true);
    expect(run('ok see you there. sounds good', DEFAULT_SETTINGS, { host: 'app.slack.com' }).some((s) => s.checkId === 'CAP_SENTENCE_START')).toBe(false);
  });
  it('caps non-correctness underlines at two per sentence', () => {
    const text = 'In order to make a decision, we need to conduct an analysis of the data which is very good and very important at this point in time.';
    const soft = run(text).filter((s) => s.category !== 'correctness' && s.category !== 'consistency');
    expect(soft.length).toBeLessThanOrEqual(2);
  });
  it('leaves long quotations alone except for spelling', () => {
    const text = 'She wrote, "In order to make a decision we must conduct an analysis of all of the recieved data first." Then she left.';
    const inQuote = run(text).filter((s) => s.start > 11 && s.end < 101);
    expect(inQuote.map((s) => s.checkId)).toEqual(['SPELL_TYPO']);
  });
  it('maps goals to rule options', () => {
    const s = parseSettings({ goals: { formality: 'formal', domain: 'email', intent: 'inform', audience: 'general' }, languageVariant: 'au' });
    expect(legacyOptions(s, false)).toEqual({ tone: 'formal', domain: 'business', dialect: 'uk', multiline: false });
    expect(legacyOptions(parseSettings({ goals: { intent: 'convince' } }), true).tone).toBe('persuasive');
  });
});
