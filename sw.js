/* MSL-Project service worker: app shell cache + network-first code + push notifications */
try{ importScripts('config.js','vendor/firebase-app-compat.js','vendor/firebase-messaging-compat.js');
  const F=self.MSL_CONFIG&&self.MSL_CONFIG.FIREBASE; if(F&&F.apiKey){ firebase.initializeApp(F); firebase.messaging(); } }catch(e){}
self.addEventListener('notificationclick', e => { const d=e.notification.data||{}; if(d.FCM_MSG) return; /* FCM SDK handles its own clicks */ const link=d.link; if(!link) return;
  e.notification.close(); e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{ const w=ws.find(x=>x.url.startsWith(self.registration.scope)); if(w){ w.navigate(link).catch(()=>{}); return w.focus(); } return clients.openWindow(link); })); });
const CACHE = 'msl-v0.10.1';
const SHELL = ['./','push.js','dashboard.js','receipt.js','tor.js','vendor/firebase-app-compat.js','vendor/firebase-messaging-compat.js','index.html','style.css','config.js','app.js','pdfgen.js','requests.js','reqpdf.js','trainings.js','returns.js','forms/wu-logo.png','manifest.webmanifest','icons/icon.svg','icons/icon-192.png','forms/p7-ATM.pdf','forms/p7-RX.pdf','forms/p7-SSE.pdf','forms/cert-receipt.pdf','forms/sample-receipt.pdf','forms/template-store.xlsx','forms/template-groups.xlsx','vendor/pdf-lib.min.js','fonts/sarabun-thai-400-normal.woff2','fonts/sarabun-thai-700-normal.woff2','fonts/sarabun-latin-400-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // backend & external: never cache
  const code = req.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (code) { // network-first: always get the newest code when online
    e.respondWith(fetch(req, {cache:'no-cache'}).then(r => { if (r && r.ok) caches.open(CACHE).then(c => c.put(req, r.clone())); return r; }).catch(() => caches.match(req).then(h => h || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => { // forms, fonts, images: cache, refresh in background
    const hit = await c.match(req);
    const net = fetch(req, {cache:'no-cache'}).then(r => { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
