// Guarda o app no aparelho para abrir sem internet. Mudou algum arquivo do app? Aumente VERSAO.
const VERSAO = 'tmt-app-1';
const CALCULO = 'tmt-calculo-0.27.7';      // Python do navegador: grande, só troca quando ele muda
const APP = ['./', 'index.html', 'app.css', 'app.js', 'base.js', 'sinc.js', 'campos.js', 'icones.js', 'motor.js', 'jsqr.js',
  'manifest.webmanifest', 'icones/simbolo.png', 'icones/icone-192.png', 'icones/favicon.png', 'icones/apple-180.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(APP.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tmt-') && k !== VERSAO && k !== CALCULO)
    .map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const guarda = u.pathname.includes('/pyodide/') ? CALCULO : VERSAO;
  e.respondWith(caches.open(guarda).then(async (c) => {
    const ja = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    if (ja) return ja;
    const r = await fetch(e.request);
    if (r.ok) c.put(e.request, r.clone());
    return r;
  }));
});
