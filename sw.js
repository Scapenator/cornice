/* Tiene una copia dell'app per aprirla anche senza internet; con internet usa sempre la versione nuova. */
var CACHE = 'cornice-1.0';
var FILES = ['./', 'index.html', 'stile.css', 'disegni.js', 'app.js', 'foto.js', 'sveglie.js', 'manifest.json', 'icona-180.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n.indexOf('cornice-') === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.url.indexOf(self.registration.scope) !== 0) return; // il meteo passa diretto
  e.respondWith(new Promise(function (ok, no) {
    var net = fetch(e.request).then(function (r) {
      if (r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
      return r;
    });
    function saved() { return caches.match(e.request, { ignoreSearch: true }); }
    var t = setTimeout(function () { saved().then(function (r) { if (r) ok(r); }); }, 4000);
    net.then(function (r) { clearTimeout(t); ok(r); }, function (err) { clearTimeout(t); saved().then(function (r) { if (r) ok(r); else no(err); }); });
  }));
});
