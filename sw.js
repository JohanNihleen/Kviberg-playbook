/* e-Playbook service worker – bara pushnotiser (ingen cache, så appen uppdateras som vanligt). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'e-Playbook';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || '#notiser' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const hash = (e.notification.data && e.notification.data.url) || '#notiser';
  const target = new URL(self.registration.scope).origin + new URL(self.registration.scope).pathname + (hash.startsWith('#') ? hash : '#' + hash);
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.startsWith(self.registration.scope)) {
        await c.focus();
        try { c.postMessage({ kvNav: hash }); } catch (_) {}
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
