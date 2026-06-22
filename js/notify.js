// ══════════════════════════════════════════
//  notify.js — local notification scheduling
// ══════════════════════════════════════════

export async function requestPermission() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export function permissionState() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

// Tell the service worker to check expiry dates and fire notifications if due
export async function scheduleExpiryCheck(scripts) {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  if (reg.active) {
    reg.active.postMessage({ type: 'SCHEDULE_CHECK', scripts });
  }
}

// Fire a local notification directly (no SW needed, app must be open)
export function localNotify(title, body) {
  if (Notification.permission !== 'granted') return;
  new Notification(title, {
    body,
    icon: '/medtrack/icons/icon-192.png'
  });
}
