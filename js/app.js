import { h, clear, closeAllSheets } from './ui.js';
import { renderToday } from './views/today.js';
import { renderDining } from './views/dining.js';
import { renderExchange } from './views/exchange.js';
import { renderSearch } from './views/search.js';
import { renderTrends } from './views/trends.js';
import { renderWorkouts } from './views/workouts.js';
import { renderSettings } from './views/settings.js';

const TABS = [
  { id: 'today', label: 'Today', icon: 'M4 12h4l2-6 4 12 2-6h4', render: renderToday },
  { id: 'dining', label: 'Dining', icon: 'M7 3v8m-3-8v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10', render: renderDining },
  { id: 'exchange', label: 'Exchange', icon: 'M4 8h13l-3-3M20 16H7l3 3', render: renderExchange },
  { id: 'search', label: 'Search', icon: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zm5-2 4 4', render: renderSearch },
  { id: 'workout', label: 'Workout', icon: 'M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11', render: renderWorkouts },
  { id: 'trends', label: 'Trends', icon: 'M4 20V10m6 10V4m6 16v-7m4 7H3', render: renderTrends },
];
const VIEWS = { ...Object.fromEntries(TABS.map(t => [t.id, t.render])), settings: renderSettings };
const TITLES = { today: 'Hoos Macros', dining: 'Dining Halls', exchange: 'Meal Exchange', search: 'Search Foods', workout: 'Workouts', trends: 'Trends', settings: 'Settings' };

const main = document.getElementById('view');
const title = document.getElementById('title');
const nav = document.getElementById('tabs');

function icon(d) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}

function go(id) {
  if (!VIEWS[id]) id = 'today';
  closeAllSheets();
  if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
  title.textContent = TITLES[id];
  for (const b of nav.querySelectorAll('button')) {
    const on = b.dataset.id === id;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  clear(main);
  main.scrollTop = 0; window.scrollTo(0, 0);
  VIEWS[id](main, go);
}

for (const t of TABS) nav.append(h('button', { 'data-id': t.id, onclick: () => go(t.id) }, icon(t.icon), h('span', { text: t.label })));
document.getElementById('settings-btn').addEventListener('click', () => go('settings'));
window.addEventListener('hashchange', () => go(location.hash.slice(1)));

// re-render Today when coming back to the app (date may have rolled over)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (location.hash.slice(1) || 'today') === 'today') go('today');
});

go(location.hash.slice(1) || 'today');

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
