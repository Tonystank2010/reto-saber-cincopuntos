/* v99: pruebas unitarias del servidor E2E y de la copia portable. */
const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('http')
const path = require('path')
const { spawn } = require('child_process')
const { canonico, portable } = require('../../tools/juego-portable.cjs')

test('portable convierte las rutas relativas en absolutas', () => {
  const p = portable(canonico())
  assert.ok(p.includes("navigator.serviceWorker.register('/sw.js'"))
  assert.ok(p.includes('<link rel="manifest" href="/manifest.json">'))
  assert.ok(p.includes("s.src='/vendor/supabase.js';"))
  assert.ok(!p.includes("register('../sw.js'"))
})

function pedir (puerto, ruta) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port: puerto, path: ruta }, r => {
      let d = ''
      r.on('data', c => { d += c })
      r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: d }))
    }).on('error', rej)
  })
}

test('servidor E2E: reescrituras, CSP, nube vacia y sin path traversal', async t => {
  const puerto = 4300 + Math.floor(Math.random() * 500)
  const srv = spawn(process.execPath, [path.join(__dirname, '../../tools/servidor-e2e.cjs'), String(puerto)], { env: { ...process.env, E2E_NUBE: '' } })
  t.after(() => srv.kill())
  await new Promise((res, rej) => { srv.stdout.on('data', res); srv.on('error', rej) })

  const raiz = await pedir(puerto, '/')
  assert.equal(raiz.status, 200)
  assert.match(raiz.headers['content-security-policy'], /object-src 'none'/)

  const juego = await pedir(puerto, '/juego/Reto-Saber.html')
  assert.match(juego.body, /window\.RS_NUBE=\{url:'',clave:''\};/, 'las pruebas nunca tocan la nube real')

  for (const r of ['/../package.json', '/..%2Fpackage.json', '/juego/..%2F..%2Fpackage.json', '/%2e%2e/%2e%2e/etc/passwd']) {
    const x = await pedir(puerto, r)
    assert.ok([403, 404].includes(x.status), r + ' devolvio ' + x.status)
    assert.ok(!x.body.includes('"devDependencies"'), r + ' filtro un archivo fuera de public/')
  }
  assert.equal((await pedir(puerto, '/no-existe.html')).status, 404)
})
