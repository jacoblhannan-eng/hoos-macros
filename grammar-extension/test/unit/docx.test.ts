// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { crc32, readDocx, writeDocx } from '../../src/editor/docx';

describe('docx', () => {
  it('crc32 matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('round-trips paragraphs, line breaks and special characters', async () => {
    const paras = ['Hello <world> & “friends”.', '', 'Line one\nLine two'];
    const blob = writeDocx(paras);
    expect(await readDocx(await blob.arrayBuffer())).toEqual(paras);
  });
});
