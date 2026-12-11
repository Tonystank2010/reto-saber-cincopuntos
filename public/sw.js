// Service worker de Reto 5aber · Cinco Puntos: guarda la app para abrirla sin conexión.
// Requiere HTTPS y se actualiza al cambiar el cache name.
// Las navegaciones son network-first: el usuario siempre recibe la versión nueva si hay internet.
const V = 'rscp-v111'
const BASE = new URL('./', self.location.href).pathname
const ARCH = ['', 'index.html', 'landing.html', 'juego/Reto-Saber.html', 'juego/banco-rs68.js', 'manifest.json', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'vendor/supabase.js', 'legal/terminos.html', 'legal/privacidad.html', 'legal/cookies.html', 'legal/quienes-somos.html']
self.addEventListener('install', e => e.waitUntil(
  caches.open(V).then(c => c.addAll(ARCH.map(path => BASE + path))).then(() => self.skipWaiting())
))
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())
))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return
  const req = e.request
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      const copia = res.clone()
      caches.open(V).then(c => c.put(req, copia)).catch(() => {})
      return res
    }).catch(() => caches.match(req).then(x => x || caches.match(BASE))))
    return
  }
  e.respondWith(caches.match(req).then(x => x || fetch(req).then(res => {
    if (res.ok && new URL(req.url).origin === self.location.origin) {
      const copia = res.clone()
      caches.open(V).then(c => c.put(req, copia)).catch(() => {})
    }
    return res
  })))
})

self.addEventListener('push', e => {
  let datos = {}
  try { datos = e.data ? e.data.json() : {} } catch (_) { datos = { cuerpo: e.data && e.data.text() } }
  const titulo = datos.titulo || 'Reto 5aber · Cinco Puntos'
  const opciones = {
    body: datos.cuerpo || 'Tienes novedades en tu camino.',
    icon: BASE + 'icon-192.png',
    badge: BASE + 'icon-192.png',
    tag: datos.etiqueta || 'reto-saber',
    data: { url: datos.url || BASE + 'juego/Reto-Saber.html' }
  }
  e.waitUntil(self.registration.showNotification(titulo, opciones))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const raw = (e.notification.data && e.notification.data.url) || BASE + 'juego/Reto-Saber.html'
  const destino = new URL(raw, new URL(BASE, self.location.origin))
  if (destino.origin === self.location.origin && !destino.pathname.startsWith(BASE)) {
    destino.pathname = BASE + destino.pathname.replace(/^\/+/, '')
  }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
    for (const c of lista) { if (c.url.indexOf(self.location.origin) === 0) { c.navigate(destino.href); return c.focus() } }
    return self.clients.openWindow(destino.href)
  }))
})
