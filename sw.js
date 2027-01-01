/* Slokkie service worker: alleen voor de meldingen van het Koninklijk Bevel.
   Hij bewaart niets en onderschept geen verzoeken, zodat een nieuwe versie van de site altijd meteen binnenkomt. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(_){}
  e.waitUntil(self.registration.showNotification(d.title || 'Bij bevel van de Koning', {
    body:d.body || 'Het Hof roept je. Open Slokkie en lees je bevel.',
    icon:'/favicon-192.png', badge:'/favicon-96.png', tag:'bevel', renotify:true, requireInteraction:true,
    vibrate:[300, 120, 300, 120, 700], data:{url:'/'}
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(cs => {
    for(const c of cs) if('focus' in c) return c.focus();
    return self.clients.openWindow('/');
  }));
});
