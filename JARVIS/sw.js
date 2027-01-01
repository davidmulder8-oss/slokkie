/* Jarvis service worker: beginscherm en meldingen als de app dicht is. Onderschept geen verzoeken */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
// De push zelf is leeg; de tekst halen we op bij de computer thuis
self.addEventListener('push', e => e.waitUntil((async () => {
  let titel = 'Jarvis', tekst = 'Meneer, er is een nieuwe melding.', tag = 'jarvis';
  try{
    const cfg = await (await (await caches.open('jarvis')).match('cfg')).json();
    const r = await fetch(cfg.api + '/api/meldingen', {headers: {'x-jarvis': cfg.token}});
    const m = (await r.json()).meldingen[0];
    if(m){ titel = 'Jarvis: ' + m.titel; tekst = m.tekst; tag = 'j' + m.at; }
  }catch(_){}
  // als de app open en zichtbaar is, geen dubbele melding
  const open = (await self.clients.matchAll({type: 'window'})).some(c => c.visibilityState === 'visible');
  if(open) return;
  await self.registration.showNotification(titel, {body: tekst, icon: 'icoon-192.png', badge: 'icoon-192.png', tag, renotify: true, data: {url: './'}});
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(cs => {
    for(const c of cs) if(c.url.includes('/JARVIS') || c.url.includes('localhost')) return c.focus();
    return self.clients.openWindow('./');
  }));
});
