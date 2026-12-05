// Pruebas de vulnerabilidades en ejecución (4-dic). Levanta tools/servidor-e2e.cjs, que imita
// vercel.json (solo publica public/), y ataca lo que un visitante podría intentar:
//  - salir de public/ (path traversal con variantes codificadas),
//  - leer archivos internos (.env, .git, package.json, docs, supabase, anexo de claves),
//  - métodos HTTP de escritura,
//  - páginas HTML sin la CSP (el resto de cabeceras de vercel.json las revisa tests/seguridad.cjs).
// Uso: node tests/vulnerabilidades.cjs
const { spawn } = require('child_process')
const http = require('http')
const path = require('path')
const fs = require('fs')

const PUERTO = 4390 + Math.floor(Math.random() * 400)
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'tools', 'servidor-e2e.cjs'), String(PUERTO)], { stdio: 'ignore' })
const pedir = (ruta, metodo = 'GET') => new Promise(res => {
  const r = http.request({ host: '127.0.0.1', port: PUERTO, path: ruta, method: metodo }, x => {
    let b = ''; x.on('data', d => { b += d }); x.on('end', () => res({ status: x.statusCode, headers: x.headers, body: b }))
  })
  r.on('error', e => res({ status: 0, error: e.message, headers: {}, body: '' })); r.end()
})
const errores = []
let n = 0
const ok = (cond, texto) => { n++; console.log((cond ? '  ✓ ' : '  ✗ ') + texto); if (!cond) errores.push(texto) }

async function esperar () { for (let i = 0; i < 50; i++) { const r = await pedir('/'); if (r.status) return; await new Promise(x => setTimeout(x, 100)) } throw new Error('el servidor no arrancó') }

;(async () => {
  try {
    await esperar()
    console.log('1. Salir de public/ (path traversal)')
    for (const ruta of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/package.json', '/%2e%2e%2fpackage.json', '/juego/../../package.json', '/..%5cpackage.json', '/%252e%252e/package.json', '/juego/%2e%2e/%2e%2e/.git/config']) {
      const r = await pedir(ruta)
      ok(!(r.status === 200 && /"name"|\[core\]/.test(r.body)), `${ruta} no expone archivos fuera de public/ (HTTP ${r.status})`)
    }
    console.log('2. Archivos internos')
    for (const ruta of ['/.env', '/.git/config', '/package.json', '/vercel.json', '/docs/piloto/revision/ANEXO-CLAVES.md', '/supabase/functions/enviar-push/index.ts', '/tests/claves-banco.json', '/AGENTS.md']) {
      const r = await pedir(ruta)
      ok(r.status === 404, `${ruta} no se publica (HTTP ${r.status})`)
    }
    ok(!fs.readdirSync(path.join(__dirname, '..', 'public'), { recursive: true }).some(f => /\.(md|env|sql|ts)$|ANEXO|claves/i.test(String(f))), 'public/ no contiene documentos, SQL, código de servidor ni el anexo de claves')
    console.log('3. Métodos de escritura')
    for (const m of ['PUT', 'DELETE', 'POST']) {
      const r = await pedir('/juego/Reto-Saber.html', m)
      ok(r.status !== 200 || r.body.length > 1000, `${m} no modifica archivos (HTTP ${r.status})`)
    }
    console.log('4. Cabeceras en cada página HTML publicada')
    const paginas = fs.readdirSync(path.join(__dirname, '..', 'public'), { recursive: true }).filter(f => String(f).endsWith('.html')).map(f => '/' + String(f).split(path.sep).join('/'))
    for (const p of paginas) {
      const r = await pedir(p)
      const h = r.headers
      ok(r.status === 200 && /default-src 'self'/.test(h['content-security-policy'] || '') && /object-src 'none'/.test(h['content-security-policy'] || ''), `${p} llega con la CSP de producción`)
    }
  } catch (e) { errores.push(e.message) } finally { srv.kill() }
  if (errores.length) { console.error(`\nvulnerabilidades: ${errores.length} problema(s)\n- ` + errores.join('\n- ')); process.exit(1) }
  console.log(`\nvulnerabilidades OK (${n} comprobaciones)`)
})()
