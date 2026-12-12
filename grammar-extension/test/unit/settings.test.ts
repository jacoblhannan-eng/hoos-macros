import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from '../../src/shared/settings/schema';

describe('settings', () => {
  it('fills defaults for an empty object', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.enabled).toBe(true);
    expect(DEFAULT_SETTINGS.goals).toEqual({ audience: 'general', formality: 'neutral', domain: 'general', intent: 'inform' });
    expect(Object.values(DEFAULT_SETTINGS.categories).every(Boolean)).toBe(true);
  });
  it('survives garbage', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ enabled: 'yes', goals: { domain: 'pirate' }, checks: 7 })).toMatchObject({ enabled: true, goals: { domain: 'general' }, checks: {} });
  });
  it('migrates Proofmark 2 settings', () => {
    const s = parseSettings({ tone: 'formal', domain: 'academic', dialect: 'uk', disabledSites: ['example.com'] });
    expect(s.goals).toMatchObject({ formality: 'formal', domain: 'academic' });
    expect(s.languageVariant).toBe('uk');
    expect(s.siteOverrides).toEqual({ 'example.com': false });
    expect(parseSettings({ tone: 'persuasive' }).goals.intent).toBe('convince');
    expect(parseSettings({ tone: 'friendly' }).goals.formality).toBe('informal');
  });
  it('keeps valid values', () => {
    const s = parseSettings({ ...DEFAULT_SETTINGS, localOnly: true, checks: { PASSIVE_VOICE: false } });
    expect(s.localOnly).toBe(true);
    expect(s.checks).toEqual({ PASSIVE_VOICE: false });
  });
});
