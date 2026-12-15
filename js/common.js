// Gym Body Map: shared by every page. Colour theme button, navbar highlight, offline cache.
{
const $ = id => document.getElementById(id);

// Colour theme: Auto follows the device, or pick Light or Dark. Saved on this device.
const TK = 'gym-body-map-theme', NAMES = {auto: 'Auto', light: 'Light', dark: 'Dark'}, NEXT = {auto: 'light', light: 'dark', dark: 'auto'};
let theme = 'auto';
try { const t = localStorage.getItem(TK); if (t === 'light' || t === 'dark') theme = t } catch (e) {}
const show = () => {
  if (theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  const b = $('theme'); if (!b) return;
  b.innerHTML = '<span class="tl">Theme: </span>' + NAMES[theme];
  b.setAttribute('aria-label', 'Colour theme: ' + NAMES[theme] + '. Tap to change.');
};
document.addEventListener('DOMContentLoaded', () => {
  show();
  const b = $('theme');
  if (b) b.addEventListener('click', () => {
    theme = NEXT[theme];
    try { theme === 'auto' ? localStorage.removeItem(TK) : localStorage.setItem(TK, theme) } catch (e) {}
    show();
  });
});

// Ask the browser to keep this app's saved data even when the phone is low on space.
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}) } catch (e) {}

// Offline cache.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  try { navigator.serviceWorker.register('sw.js').catch(() => {}) } catch (e) {}
  // When a new version takes over, reload once so the page and its styles match. A workout in progress is saved, so nothing is lost.
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload() } });
}
}
