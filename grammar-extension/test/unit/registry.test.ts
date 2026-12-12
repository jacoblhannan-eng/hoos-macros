import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHECKS, getCheck, isCheckEnabled } from '../../src/shared/checks/registry';
import { checkIdForRule } from '../../src/shared/checks/ruleEngine';

const legacyDir = join(import.meta.dirname, '../../src/shared/checks/legacy');
const legacyRules = new Set<string>();
for (const f of readdirSync(legacyDir).filter((n) => n.endsWith('.js'))) {
  for (const m of readFileSync(join(legacyDir, f), 'utf8').matchAll(/rule: '([a-z0-9-]+)'/g)) if (m[1] && !m[1].endsWith('-')) legacyRules.add(m[1]);
}

describe('check registry', () => {
  it('has unique ids', () => {
    expect(new Set(CHECKS.map((c) => c.id)).size).toBe(CHECKS.length);
  });
  it('maps every ported rule to a registered check', () => {
    expect(legacyRules.size).toBeGreaterThan(100);
    const missing = [...legacyRules].filter((r) => !getCheck(checkIdForRule(r)));
    expect(missing).toEqual([]);
  });
  it('maps confused-word rules to CONFUSED_HOMOPHONE', () => {
    expect(checkIdForRule('confused-your')).toBe('CONFUSED_HOMOPHONE');
  });
  it('respects overrides', () => {
    expect(isCheckEnabled('PASSIVE_VOICE', {})).toBe(true);
    expect(isCheckEnabled('PASSIVE_VOICE', { PASSIVE_VOICE: false })).toBe(false);
    expect(isCheckEnabled('COMMA_SERIAL', {})).toBe(false);
  });
});
