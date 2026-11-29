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
    res.writeHead(200, { 'Content-Type': MIME[path.extname(archivo).toLowerCase()] || 'application/octet-stream' })
    res.end(datos)
  })
}).listen(PUERTO, () => console.log('Servidor E2E en http://localhost:' + PUERTO))
