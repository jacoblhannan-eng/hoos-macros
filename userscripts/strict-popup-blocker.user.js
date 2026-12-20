// ==UserScript==
// @name         Strict Popup Blocker
// @description  Blocks window.open, scripted new-tab links and forms. Tap the toast to open anyway.
// @match        *://*/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// ==/UserScript==
(() => {
  const ALLOW = []; // e.g. ['bank.com', 'github.com'] — popups allowed here
  const host = location.hostname;
  if (ALLOW.some(d => host === d || host.endsWith('.' + d))) return;

  const realOpen = window.open.bind(window);
  const isNewTab = t => t && !/^_(self|top|parent)$/i.test(t);

  function toast(url) {
    const show = () => {
      const el = document.createElement('div');
      el.textContent = 'Popup blocked — tap to open';
      Object.assign(el.style, {
        position: 'fixed', bottom: '16px', left: '50%', transform: 'translateX(-50%)',
        zIndex: 2147483647, background: '#222', color: '#fff', padding: '10px 14px',
        borderRadius: '8px', font: '14px -apple-system, sans-serif',
        boxShadow: '0 2px 8px rgba(0,0,0,.4)'
      });
      el.addEventListener('click', () => { el.remove(); if (url) realOpen(url, '_blank'); });
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 4000);
    };
    document.body ? show() : addEventListener('DOMContentLoaded', show, { once: true });
  }

  // 1. Script-opened windows (incl. popunders on "any click" handlers)
  window.open = function (url) { toast(url ? String(url) : ''); return null; };

  // 2. Links clicked by script, not by you
  const realClick = HTMLElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (isNewTab(this.target)) return toast(this.href);
    return realClick.call(this);
  };
  const realDispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function (ev) {
    const a = ev && ev.type === 'click' && this.closest && this.closest('a');
    if (a && isNewTab(a.target)) { toast(a.href); return false; }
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
})();
