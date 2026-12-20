// ==UserScript==
// @name         Strict Popup Blocker
// @description  Blocks popups everywhere; on STRICT sites also blocks click-hijack overlays and redirects. Tap the banner to go anyway.
// @version      2.0
// @updateURL    https://raw.githubusercontent.com/jacoblhannan-eng/hoos-macros/claude/sleepy-goldberg-xpwir6/userscripts/strict-popup-blocker.user.js
// @downloadURL  https://raw.githubusercontent.com/jacoblhannan-eng/hoos-macros/claude/sleepy-goldberg-xpwir6/userscripts/strict-popup-blocker.user.js
// @match        *://*/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// ==/UserScript==
(() => {
  // Sites where popups are allowed (exact domain or subdomain).
  const ALLOW = [];
  // Words in a site's address that turn on STRICT mode (also covers its embedded video players).
  const STRICT = ['crackedstreams'];

  const matches = (h, list) => list.some(d => h === d || h.endsWith('.' + d));
  const host = location.hostname;
  if (matches(host, ALLOW)) return;

  // Strict if this page, or the page it is embedded in, matches a STRICT word.
  const origins = [location.origin, ...Array.from(location.ancestorOrigins || [])];
  const strict = origins.some(o => STRICT.some(w => o.toLowerCase().includes(w)));

  const realOpen = window.open.bind(window);
  const isNewTab = t => t && !/^_(self|parent)$/i.test(t);
  const isOtherSite = url => {
    try { const u = new URL(url, location.href); return /^https?:$/.test(u.protocol) && u.hostname !== host; }
    catch { return false; }
  };
  let bypass = false;

  function toast(url, sameTab) {
    const show = () => {
      const el = document.createElement('div');
      let label = '';
      try { label = url ? ' (' + new URL(url, location.href).hostname + ')' : ''; } catch {}
      el.textContent = (sameTab ? 'Redirect blocked' : 'Popup blocked') + label + ' — tap to go anyway';
      Object.assign(el.style, {
        position: 'fixed', bottom: '16px', left: '50%', transform: 'translateX(-50%)',
        zIndex: 2147483647, background: '#222', color: '#fff', padding: '10px 14px',
        borderRadius: '8px', font: '14px -apple-system, sans-serif', maxWidth: '90vw',
        boxShadow: '0 2px 8px rgba(0,0,0,.4)'
      });
      el.addEventListener('click', e => {
        e.stopPropagation(); el.remove();
        if (!url) return;
        bypass = true;
        sameTab ? (top.location.href = url) : realOpen(url, '_blank');
      });
      (document.body || document.documentElement).appendChild(el);
      setTimeout(() => el.remove(), 4000);
    };
    document.body ? show() : addEventListener('DOMContentLoaded', show, { once: true });
  }

  // 1. Script-opened windows (incl. popunders on "any click" handlers)
  window.open = function (url) { toast(url ? String(url) : ''); return null; };

  // 2. Links clicked by script, not by you
  const realClick = HTMLElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (isNewTab(this.target) || (strict && isOtherSite(this.href))) return toast(this.href);
    return realClick.call(this);
  };
  const realDispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function (ev) {
    const a = ev && ev.type === 'click' && this.closest && this.closest('a');
    if (a && (isNewTab(a.target) || (strict && isOtherSite(a.href)))) { toast(a.href); return false; }
    return realDispatch.call(this, ev);
  };

  // 3. Forms submitted by script into a new tab
  const realSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (isNewTab(this.target)) return toast(this.action);
    return realSubmit.call(this);
  };
  const realRequestSubmit = HTMLFormElement.prototype.requestSubmit;
  HTMLFormElement.prototype.requestSubmit = function (...args) {
    if (isNewTab(this.target)) return toast(this.action);
    return realRequestSubmit.apply(this, args);
  };

  if (!strict) return;

  // 4. STRICT: your own taps on links to other sites (invisible overlays over the player).
  //    The link is blocked, and if it is an overlay it is removed so your next tap hits the real player.
  const onTap = e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || bypass || (!isOtherSite(a.href) && !isNewTab(a.target))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== 'click') return;
    toast(a.href, !isNewTab(a.target));
    const pos = getComputedStyle(a).position;
    if (pos === 'absolute' || pos === 'fixed') a.remove();
  };
  ['click', 'auxclick'].forEach(t => window.addEventListener(t, onTap, true));

  // 5. STRICT: embedded players can't redirect this tab or open popups.
  //    If a player then refuses to load ("sandbox not allowed"), set this to false.
  const SANDBOX_PLAYERS = true;
  if (SANDBOX_PLAYERS && window === top) {
    const lock = f => {
      if (f.dataset.spb || !f.src || !isOtherSite(f.src)) return;
      f.dataset.spb = '1';
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation allow-pointer-lock');
      const parent = f.parentNode, next = f.nextSibling; // re-insert so the sandbox applies
      if (parent) { f.remove(); parent.insertBefore(f, next); }
    };
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
      if (n.tagName === 'IFRAME') lock(n);
      else if (n.querySelectorAll) n.querySelectorAll('iframe').forEach(lock);
    }))).observe(document, { childList: true, subtree: true });
  }

  // 6. STRICT: the page sending the whole tab to another site (needs iOS 26 / Safari 26+).
  if (window.navigation && window === top) {
    navigation.addEventListener('navigate', e => {
      if (bypass || !e.cancelable || e.navigationType === 'traverse' || e.navigationType === 'reload') return;
      if (!isOtherSite(e.destination.url)) return;
      e.preventDefault();
      toast(e.destination.url, true);
    });
  }
})();
