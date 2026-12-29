// Réseau d'abord, copie locale si on est hors ligne.
// L'origine est partagée avec d'autres apps : on ne touche qu'aux caches « studio-2027-* ».
const CACHE = 'studio-2027-v3';
const FICHIERS = ["./", "index.html", "style.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "/vie-hub/commun/sauvegarde.js", "js/stock.js", "js/ui.js", "js/ia.js", "js/medias.js", "js/formats.js", "js/analyse.js", "js/clips.js", "js/meme.js", "js/pages/boutique.js", "js/pages/progres.js", "js/pages/filmer.js", "js/pages/atelier.js", "js/pages/accueil.js", "js/pages/theme.js", "js/pages/decortiquer.js", "js/pages/idees.js", "js/pages/projets.js", "js/pages/prompteur.js", "js/pages/montage.js", "js/pages/calendrier.js", "js/pages/chat.js", "js/pages/reglages.js", "js/app.js"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FICHIERS.map(f => c.add(f).catch(() => { })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(l => Promise.all(l.filter(k => k.startsWith('studio-2027-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !(u.href.startsWith(self.registration.scope) || u.pathname === '/vie-hub/commun/sauvegarde.js')) return;
  e.respondWith(fetch(r).then(rep => {
    if (rep.ok) { const copie = rep.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copie))); }
    return rep;
  }).catch(async () => {
    const c = await caches.open(CACHE);
    return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await c.match('index.html')) || Response.error();
  }));
});
