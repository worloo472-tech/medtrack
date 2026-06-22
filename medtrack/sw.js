const CACHE = 'medtrack-v1';
const ASSETS = [
  '/medtrack/',
  '/medtrack/index.html',
  '/medtrack/manifest.json',
  '/medtrack/css/app.css',
  '/medtrack/js/app.js',
  '/medtrack/js/store.js',
  '/medtrack/js/notify.js',
  '/medtrack/js/views/today.js',
  '/medtrack/js/views/scripts.js',
  '/medtrack/js/views/tracker.js',
  '/medtrack/js/views/collect.js',
  '/medtrack/js/views/caregiver.js',
  '/medtrack/js/components/modals.js',
  '/medtrack/js/components/pin.js',
  '/medtrack/icons/icon-192.png',
  '/medtrack/icons/icon-512.png'
];

// ── Install: cache all assets ──
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

// ── Activate: clean old caches ──
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first strategy ──
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(resp => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return resp;
      }).catch(() => caches.match('/medtrack/'));
    })
  );
});

// ── Push notifications ──
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(data.title || 'MedTrack', {
      body: data.body || '',
      icon: '/medtrack/icons/icon-192.png',
      badge: '/medtrack/icons/icon-192.png',
      tag: data.tag || 'medtrack',
      data: data
    })
  );
});

// ── Notification click ──
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      if (list.length) return list[0].focus();
      return clients.openWindow('/medtrack/');
    })
  );
});

// ── Background sync for scheduled notifications ──
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SCHEDULE_CHECK') {
    checkExpiryNotifications(e.data.scripts);
  }
});

function checkExpiryNotifications(scripts) {
  if (!scripts || !scripts.length) return;
  const today = new Date(); today.setHours(0,0,0,0);
  scripts.forEach(s => {
    if (!s.expiry) return;
    const exp = new Date(s.expiry + 'T12:00:00');
    const daysLeft = Math.round((exp - today) / 86400000);
    if (daysLeft === 30 || daysLeft === 14 || daysLeft === 7 || daysLeft === 0 || daysLeft < 0) {
      let body = '';
      if (daysLeft < 0) body = `Your script expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft)===1?'':'s'} ago. Please get a new script.`;
      else if (daysLeft === 0) body = `Your script expires today. Please see your doctor.`;
      else body = `Your script expires in ${daysLeft} day${daysLeft===1?'':'s'}. Time to book with your doctor.`;
      self.registration.showNotification('MedTrack — Script Expiry', {
        body: `${s.pharma}: ${body}`,
        icon: '/medtrack/icons/icon-192.png',
        tag: 'expiry-' + s.id,
        requireInteraction: true
      });
    }
  });
}
