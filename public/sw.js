// Service worker de Reto 5aber · Cinco Puntos: guarda la app para abrirla sin conexión.
// Requiere HTTPS y se actualiza al cambiar el cache name.
// Las navegaciones son network-first: el usuario siempre recibe la versión nueva si hay internet.
const V = 'rscp-v144'
const BASE = new URL('./', self.location.href).pathname
const ARCH = ['', 'index.html', 'landing.html', 'juego/Reto-Saber.html', 'juego/banco-rs68.js', 'manifest.json', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'badge-96.png', 'vendor/supabase.js', 'legal/terminos.html', 'legal/privacidad.html', 'legal/cookies.html', 'legal/quienes-somos.html']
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
    /* v129: con red lenta la pagina se quedaba en blanco esperando. Si la red no responde en 4 s
       y hay copia guardada, se abre la copia (la red sigue y actualiza el cache para la proxima). */
    const red = fetch(req).then(res => {
      /* v134: solo se guarda una respuesta buena y sin redireccion; una copia con redireccion o de error
         dejaba la app instalada en blanco cuando se usaba como respaldo. */
      if (res.ok && !res.redirected && res.type === 'basic') {
        const copia = res.clone()
        caches.open(V).then(c => c.put(req, copia)).catch(() => {})
      }
      return res
    })
    const guardada = () => caches.match(req, { ignoreSearch: true }).then(x => x || caches.match(BASE))
    const limite = new Promise(ok => setTimeout(() => guardada().then(x => ok(x || null)), 4000))
    e.respondWith(Promise.race([red, limite]).then(r => r || red).catch(() => guardada()))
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

// v121: avisos mas animados. Los textos del servidor no llevan emojis; aqui se les pone un
// emoji segun el tema (escapes \u para que el codigo fuente siga sin emojis). El badge es un
// icono blanco sobre fondo transparente: Android solo usa su silueta (con un icono lleno
// mostraba un cuadro blanco).
const TEMAS = [
  [/racha|d[ií]as seguidos|fuego/i, '\uD83D\uDD25', 'Seguir con mi racha'],
  [/vida|coraz/i, '\u2764\uFE0F', 'Recuperar vidas'],
  [/misi[oó]n|meta del d[ií]a/i, '\uD83C\uDFAF', 'Ver misiones'],
  [/liga|puesto|ranking|divisi[oó]n/i, '\uD83C\uDFC6', 'Ver la liga'],
  [/examen|simulacro|prueba/i, '\uD83D\uDCDD', 'Practicar'],
  [/repaso|repasar|tarea/i, '\uD83E\uDDE0', 'Repasar'],
  [/logro|felicit|superaste|nuevo r[eé]cord/i, '\uD83C\uDF89', 'Ver mi logro']
]
const CIERRES = ['\u2728', '\uD83D\uDCAA', '\uD83D\uDE80', '\uD83D\uDCDA']
const TIENE_EMOJI = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B50\u2764]/u
function animar(datos) {
  const t = String(datos.titulo || 'Reto 5aber · Cinco Puntos')
  const c = String(datos.cuerpo || '¡Tu camino te espera! Una lección de 5 minutos hoy ayuda mucho.')
  const tema = TEMAS.find(x => x[0].test(t + ' ' + c)) || [null, '\uD83D\uDCDA', 'Jugar ahora']
  const cierre = CIERRES[(t.length + c.length) % CIERRES.length]
  return {
    titulo: TIENE_EMOJI.test(t) ? t : tema[1] + ' ' + t,
    cuerpo: TIENE_EMOJI.test(c) ? c : c + ' ' + cierre,
    accion: tema[2]
  }
}
self.addEventListener('push', e => {
  let datos = {}
  try { datos = e.data ? e.data.json() : {} } catch (_) { datos = { cuerpo: e.data && e.data.text() } }
  const a = animar(datos)
  const opciones = {
    body: a.cuerpo,
    icon: BASE + 'icon-192.png',
    badge: BASE + 'badge-96.png',
    tag: datos.etiqueta || 'reto-saber',
    renotify: true,
    lang: 'es',
    vibrate: [80, 40, 120],
    timestamp: Date.now(),
    actions: [{ action: 'abrir', title: a.accion }],
    data: { url: datos.url || BASE + 'juego/Reto-Saber.html' }
  }
  e.waitUntil(self.registration.showNotification(a.titulo, opciones))
})
self.addEventListener('message', e => {
  // El juego pide mostrar avisos locales por aqui para que lleven el mismo diseno.
  const d = e.data
  if (d && d.tipo === 'aviso') self.registration.showNotification(animar(d).titulo, {
    body: animar(d).cuerpo, icon: BASE + 'icon-192.png', badge: BASE + 'badge-96.png', tag: d.etiqueta || 'reto-saber',
    lang: 'es', vibrate: [80, 40, 120], actions: [{ action: 'abrir', title: animar(d).accion }], data: { url: BASE + 'juego/Reto-Saber.html' }
  })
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
