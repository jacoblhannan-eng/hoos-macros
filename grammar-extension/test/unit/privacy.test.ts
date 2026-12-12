// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { isPaymentFrame, isSensitiveField, isSensitiveHost, siteEnabled } from '../../src/shared/privacy';
import { editableFrom } from '../../src/content/fields';

const make = (html: string): HTMLElement => {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild;
  if (!(el instanceof HTMLElement)) throw new Error('bad html');
  return el;
};

describe('privacy', () => {
  it('never reads sensitive fields', () => {
    expect(isSensitiveField(make('<input type="password">'))).toBe(true);
    expect(isSensitiveField(make('<input autocomplete="cc-number">'))).toBe(true);
    expect(isSensitiveField(make('<input autocomplete="one-time-code">'))).toBe(true);
    expect(isSensitiveField(make('<input name="cardNumber">'))).toBe(true);
    expect(isSensitiveField(make('<textarea name="message"></textarea>'))).toBe(false);
  });
  it('defaults banking/health sites off, but allows overrides', () => {
    expect(isSensitiveHost('www.chase.com')).toBe(true);
    expect(isSensitiveHost('mychart.example.org')).toBe(true);
    expect(isSensitiveHost('mail.google.com')).toBe(false);
    expect(siteEnabled('www.chase.com', true, {})).toBe(false);
    expect(siteEnabled('www.chase.com', true, { 'www.chase.com': true })).toBe(true);
    expect(siteEnabled('example.com', true, { 'example.com': false })).toBe(false);
    expect(siteEnabled('example.com', false, {})).toBe(false);
    expect(isPaymentFrame('js.stripe.com')).toBe(true);
    expect(siteEnabled('js.stripe.com', true, { 'js.stripe.com': true })).toBe(false);
  });
  it('finds field roots', () => {
    expect(editableFrom(make('<textarea></textarea>'))?.tagName).toBe('TEXTAREA');
    expect(editableFrom(make('<input type="email">'))).toBeNull();
    expect(editableFrom(make('<textarea readonly></textarea>'))).toBeNull();
    expect(editableFrom(make('<div data-gramm="false"><textarea></textarea></div>').querySelector('textarea'))).toBeNull();
  });
});
