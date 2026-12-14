// v68: servidor estatico para las pruebas E2E que imita las reescrituras de
// vercel.json (la raiz sirve la landing; /demo/... sirve el juego). Uso:
//   node tools/servidor-e2e.cjs 4173
const http = require('http')
const fs = require('fs')
const path = require('path')

const RAIZ = path.join(__dirname, '..')
const PUERTO = +process.argv[2] || 4173
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8'
}
const REESCRITURAS = {
  '/': '/landing.html',
  '/landing.html': '/landing.html',
  '/demo/Reto-Saber-Demo.html': '/juego/Reto-Saber.html'
}
// Misma politica que vercel.json (M8). Desde el 2 de diciembre de 2026 es obligatoria
// (Content-Security-Policy): las pruebas E2E corren con la misma restriccion que produccion.
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://challenges.cloudflare.com; " +
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com; " +
  "frame-src https://challenges.cloudflare.com; " +
  "img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; " +
  "media-src 'self' data: blob:; manifest-src 'self' data:; worker-src 'self' blob:; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'"

http.createServer((req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (REESCRITURAS[ruta]) ruta = REESCRITURAS[ruta]
  const archivo = path.normalize(path.join(RAIZ, 'public', ruta))
  if (!archivo.startsWith(path.join(RAIZ, 'public'))) {
    res.writeHead(403, { 'Content-Type': 'text/plain' })
    return res.end('Prohibido')
  }
  fs.readFile(archivo, (err, datos) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      return res.end('No encontrado')
    }
    // v93: las pruebas nunca deben tocar el Supabase de produccion (creaban cuentas
    // @reto.test reales y llenaban los registros). Se vacia la configuracion de la
    // nube del juego servido; el juego queda en modo local. E2E_NUBE=1 la conserva.
    if (path.basename(archivo) === 'Reto-Saber.html' && process.env.E2E_NUBE !== '1') {
      datos = Buffer.from(datos.toString('utf8').replace(/window\.RS_NUBE=\{url:'[^']*',clave:'[^']*'\};/, "window.RS_NUBE={url:'',clave:''};"))
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(archivo).toLowerCase()] || 'application/octet-stream',
      'Content-Security-Policy': CSP
    })
    res.end(datos)
  })
}).listen(PUERTO, () => console.log('Servidor E2E en http://localhost:' + PUERTO))
