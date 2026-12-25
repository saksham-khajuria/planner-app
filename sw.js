// Serves the app from the phone. VERSION and FILES are written by `npm run stamp`.
const VERSION = '4db4e4d678c3';
const FILES = ["./","fonts/bangers-latin-ext.woff2","fonts/bangers-latin.woff2","fonts/fraunces-latin-ext.woff2","fonts/fraunces-latin.woff2","fonts/inter-latin-ext.woff2","fonts/inter-latin.woff2","fonts/klee-latin-ext.woff2","fonts/klee-latin.woff2","icons/photo-180.png","icons/photo-192.png","icons/photo-512.png","index.html","js/app.js","js/arrange.js","js/blocks/anytime.js","js/blocks/day.js","js/blocks/general.js","js/blocks/lists.js","js/blocks/money.js","js/blocks/now.js","js/blocks/pause.js","js/blocks/pins.js","js/blocks/plan.js","js/blocks/quick.js","js/blocks/rhythm.js","js/blocks/small.js","js/blocks/todo.js","js/blocks/trackers.js","js/blocks/work.js","js/charts.js","js/climb.js","js/cloud.js","js/config.js","js/db.js","js/hero.js","js/logger.js","js/logic.js","js/looks.js","js/merge.js","js/more.js","js/paste.js","js/push.js","js/remind.js","js/shade.js","js/state.js","js/sync.js","js/tabs.js","js/theme.js","js/ui.js","js/version.js","manifest.webmanifest","styles.css"];
const PREFIX = 'planner-app-', CACHE = PREFIX + VERSION;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
// Other sites on this address have their own caches, so remove only ours.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activate') self.skipWaiting(); });
// Notifications. Every message must show something, or the phone stops delivering them.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch { /* shown without details */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Planner', { body: m.body || '', icon: 'icons/photo-192.png', ...(m.tag ? { tag: m.tag, renotify: true } : {}) }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => { const c = l.find(w => w.url.startsWith(self.registration.scope)); return c ? c.focus() : self.clients.openWindow('./'); }));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
