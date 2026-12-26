// Toont pushmeldingen van Allytact, ook als het dashboard dicht is. Doet verder niets: geen cache, geen verzoeken.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let note = {};
  try { note = e.data.json(); } catch { /* Zonder inhoud volgt een algemene melding. */ }
  e.waitUntil(self.registration.showNotification(note.title || 'Allytact', {
    body: note.body || '', tag: note.tag, renotify: !!note.tag, requireInteraction: !!note.stay,
    icon: '/assets/icon-192.png', badge: '/assets/icon-192.png', data: { url: note.url || '/account/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/account/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    // Een open dashboard van dezelfde alliantie gaat voor op een nieuw venster.
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = open.find(c => { const u = new URL(c.url); return u.pathname === url.pathname && u.search === url.search; });
    if (!same) return self.clients.openWindow(url.href);
    same.postMessage({ allytact: 'open', hash: url.hash });
    return same.focus();
  })());
});
