/** Where Proofmark must never run (spec §8). */

/** Fields we never read. */
export function isSensitiveField(el: Element): boolean {
  if (el instanceof HTMLInputElement) {
    const type = (el.getAttribute('type') ?? 'text').toLowerCase();
    if (type === 'password' || type === 'email' || type === 'tel' || type === 'number' || type === 'url') return true;
  }
  const ac = (el.getAttribute('autocomplete') ?? '').toLowerCase();
  if (/\bcc-|one-time-code|current-password|new-password|username/.test(ac)) return true;
  const name = `${el.getAttribute('name') ?? ''} ${el.id} ${el.getAttribute('aria-label') ?? ''}`.toLowerCase();
  if (/card.?num|cvv|cvc|security.?code|iban|routing|ssn|social.?security|passcode|otp\b/.test(name)) return true;
  return false;
}

/** Banking, payments and health portals are off by default (the user can turn a site back on). */
const SENSITIVE_HOSTS = [
  /(^|\.)(chase|wellsfargo|bankofamerica|citi|citibank|capitalone|usbank|pnc|tdbank|ally|discover|americanexpress|schwab|fidelity|vanguard|hsbc|barclays|santander|natwest|lloydsbank|monzo|revolut|wise|paypal|venmo|stripe|squareup)\.(com|co\.uk|net)$/,
  /(^|\.)(mychart|patientportal|followmyhealth|healthvault|kaiserpermanente|onemedical|zocdoc)\./,
  /(^|\.)(secure|checkout|pay|payments|billing)\./
];

export function isSensitiveHost(host: string): boolean {
  return SENSITIVE_HOSTS.some((re) => re.test(host));
}

/** Payment iframes are commonly served from these hosts. */
export function isPaymentFrame(host: string): boolean {
  return /(^|\.)(js\.stripe\.com|checkout\.stripe\.com|pay\.google\.com|braintreegateway\.com|adyen\.com|paypal\.com|checkout\.com|squareup\.com)$/.test(host);
}

export function siteEnabled(host: string, enabled: boolean, overrides: Record<string, boolean>): boolean {
  if (!enabled) return false;
  if (isPaymentFrame(host)) return false;
  const o = overrides[host];
  if (o !== undefined) return o;
  return !isSensitiveHost(host);
}
