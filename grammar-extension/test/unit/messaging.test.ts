import { describe, expect, it } from 'vitest';
import { RequestSchema, ResponseSchemas } from '../../src/shared/messaging/contracts';

describe('message contracts', () => {
  it('accepts valid requests', () => {
    for (const m of [{ type: 'ping' }, { type: 'dictionary/add', word: ' Proofmark ' }, { type: 'dismissals/add', key: 'SVA|was|abc', checkId: 'SVA', host: 'example.com' }]) {
      expect(RequestSchema.safeParse(m).success).toBe(true);
    }
    const add = RequestSchema.parse({ type: 'dictionary/add', word: '  word  ' });
    expect(add).toEqual({ type: 'dictionary/add', word: 'word' });
  });
  it('rejects unknown or malformed requests', () => {
    for (const m of [{}, { type: 'nope' }, { type: 'dictionary/add' }, { type: 'dictionary/add', word: '' }, { type: 'dictionary/add', word: 'x'.repeat(65) }, 'ping', null]) {
      expect(RequestSchema.safeParse(m).success).toBe(false);
    }
  });
  it('validates responses', () => {
    expect(ResponseSchemas['dictionary/list'].safeParse({ words: ['a'] }).success).toBe(true);
    expect(ResponseSchemas['dictionary/list'].safeParse({ words: [1] }).success).toBe(false);
    expect(ResponseSchemas['dismissals/add'].safeParse({ keys: [], suppressed: [], newlySuppressed: null }).success).toBe(true);
  });
});
