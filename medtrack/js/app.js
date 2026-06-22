// ══════════════════════════════════════════
//  app.js — boot, routing, SW registration
// ══════════════════════════════════════════
import { openDB } from './store.js';
import { initPin, lockApp, pinKey, pinDel } from './components/pin.js';
import { requestPermission, permissionState } from './notify.js';
import { renderToday, initTodayModals } from './views/today.js';
import { renderScripts, initScriptModals } from './views/scripts.js';
import { renderTracker } from './views/tracker.js';
import { renderCollect } from './views/collect.js';
import { renderCaregiver } from './views/caregiver.js';

// ── Service worker ──
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/medtrack/sw.js', { scope: '/medtrack/' })
    .then(reg => console.log('SW registered', reg.scope))
    .catch(err => console.warn('SW failed', err));
}

// ── Expose PIN handlers to HTML ──
window._pinKey = pinKey;
window._pinDel = pinDel;
window._lockApp = lockApp;

// ── View routing ──
const VIEW_RENDERERS = {
  today:     renderToday,
  scripts:   renderScripts,
  tracker:   renderTracker,
  collect:   renderCollect,
  caregiver: renderCaregiver,
  add:       () => {}
};

window._showView = (name) => {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  const viewEl = document.getElementById('view-' + name);
  const tabEl  = document.querySelector(`[data-view="${name}"]`);
  if (viewEl) viewEl.classList.add('active');
  if (tabEl)  tabEl.classList.add('active');
  if (VIEW_RENDERERS[name]) VIEW_RENDERERS[name]();
};

// ── Notification permission banner ──
async function maybeShowNotifBanner() {
  const state = permissionState();
  const banner = document.getElementById('notif-banner');
  if (!banner) return;
  if (state === 'default') {
    banner.style.display = 'flex';
  } else {
    banner.style.display = 'none';
  }
}

window._requestNotif = async () => {
  await requestPermission();
  maybeShowNotifBanner();
};

// ── Boot ──
async function boot() {
  await openDB();
  initTodayModals();
  initScriptModals();
  maybeShowNotifBanner();
  await initPin(() => {
    // After unlock, render the default view
    window._showView('today');
  });
}

document.addEventListener('DOMContentLoaded', boot);
