/* v99: pruebas unitarias de la demostracion: el generador (tools/generar-demo.cjs) y las
   reglas del interruptor (tools/demo/modulo.js), sin navegador. */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { demo, CONFIG } = require('../../tools/generar-demo.cjs')
const { canonico } = require('../../tools/juego-portable.cjs')

const JUEGO = canonico()
const DEMO = demo(JUEGO)

test('la demo esta al dia con el juego (node tools/generar-demo.cjs)', () => {
  // El generador escribe LF. En Windows el archivo del repositorio puede tener CRLF:
  // se comparan los dos textos con el mismo final de linea.
  const sinCR = s => s.replace(/\r\n/g, '\n')
  assert.equal(sinCR(fs.readFileSync(path.join(__dirname, '../../public/juego/demo.html'), 'utf8')), sinCR(DEMO))
})

test('la demo no se conecta a la nube del juego ni crea cuentas', () => {
  assert.match(DEMO, /window\.RS_NUBE=\{url:'',clave:''\};/)
  // La unica aparicion de la clave publicable es la del interruptor.
  assert.equal((DEMO.match(/sb_publishable_/g) || []).length, 1)
  assert.match(DEMO, /window\.RS_DEMO=\{[^\n]*"control":\{"url":"https:\/\/[a-z0-9]+\.supabase\.co","clave":"sb_publishable_/)
})

test('la demo guarda todo con claves propias', () => {
  assert.doesNotMatch(DEMO, /'retosaber\./)
  assert.doesNotMatch(DEMO, /localStorage\.(get|set|remove)Item\(KS?[,)|]/)
  assert.match(DEMO, /localStorage\.getItem\('retosaberdemo\.v3'\)/)
  assert.match(DEMO, /indexedDB\.open\('retosaberdemo',/)
})

test('la demo no se instala como app ni se indexa', () => {
  assert.doesNotMatch(DEMO, /rel="manifest"/)
  assert.match(DEMO, /<meta name="robots" content="noindex,nofollow">/)
  assert.match(DEMO, /<title>Reto 5aber · Demostración<\/title>/)
})

test('el generador rechaza claves que no sean publicables o una URL extrana', () => {
  const conSecreta = JUEGO.replace(/clave:'sb_publishable_[^']*'/, "clave:'sb_secret_abcdefghijklmnop'")
  assert.throws(() => demo(conSecreta), /clave publicable/)
  const conJwt = JUEGO.replace(/clave:'sb_publishable_[^']*'/, "clave:'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.x'")
  assert.throws(() => demo(conJwt), /clave publicable/)
  const otraUrl = JUEGO.replace(/url:'https:\/\/[a-z0-9]+\.supabase\.co'/, "url:'https://atacante.example.com'")
  assert.throws(() => demo(otraUrl), /URL de Supabase/)
  assert.throws(() => demo('<html></html>'), /RS_NUBE/)
})

// ---- reglas del interruptor (modulo.js) en un DOM minimo ----
function cargarModulo () {
  const el = () => ({ style: {}, classList: { add () {}, remove () {}, contains () { return false } }, setAttribute () {}, removeAttribute () {}, appendChild () {}, addEventListener () {}, querySelectorAll () { return [] } })
  const doc = { head: el(), body: el(), createElement: el, getElementById: () => null, addEventListener () {}, visibilityState: 'visible' }
  const win = { RS_DEMO: { venceMax: '2027-03-31', leccionesMax: 5, horasCache: 72, control: {} } }
  const ctx = vm.createContext({ window: win, document: doc, localStorage: { getItem: () => null, setItem () {} }, setInterval () {}, setTimeout () {}, clearTimeout () {}, Date, Math, JSON, String })
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../tools/demo/modulo.js'), 'utf8'), ctx)
  return win.RSDEMO._puro
}
const P = cargarModulo()

test('normalizar acota lecciones entre 1 y el maximo del archivo', () => {
  assert.equal(P.normalizar({ activa: true, vence: '2026-12-31', lecciones: 50 }).lecciones, CONFIG.leccionesMax)
  assert.equal(P.normalizar({ activa: true, vence: '2026-12-31', lecciones: 0 }).lecciones, 1)
  assert.equal(P.normalizar({ activa: true, vence: '2026-12-31', lecciones: -4 }).lecciones, 1)
  assert.equal(P.normalizar({ activa: true, vence: '2026-12-31', lecciones: '3' }).lecciones, 3)
})

test('normalizar solo acepta activa === true y fechas validas', () => {
  assert.equal(P.normalizar({ activa: 'true', vence: '2026-12-31' }).activa, false)
  assert.equal(P.normalizar({ activa: 1, vence: '2026-12-31' }).activa, false)
  assert.equal(P.normalizar({ activa: true, vence: 'manana' }).vence, '')
  assert.equal(P.normalizar(null).activa, false)
  assert.equal(P.normalizar({ activa: true, vence: '2026-12-31', mensaje: 'x'.repeat(500) }).mensaje.length, 200)
})

test('decidir: abre solo si esta activa y dentro de las dos fechas', () => {
  assert.equal(P.decidir(null), 'sin-verificar')
  assert.equal(P.decidir({ activa: false, vence: '2099-01-01' }), 'apagada')
  assert.equal(P.decidir({ activa: true, vence: '2020-01-01' }), 'vencida')
  assert.equal(P.decidir({ activa: true, vence: '' }), 'vencida')
  const tope = P.decidir({ activa: true, vence: '2099-01-01' })
  const hoy = new Date().toISOString().slice(0, 10)
  assert.equal(tope, hoy > '2027-03-31' ? 'vencida' : null, 'el tope fijo del archivo manda')
})

test('fechaLarga escribe la fecha en espanol', () => {
  assert.equal(P.fechaLarga('2027-03-31'), '31 de marzo de 2027')
  assert.equal(P.fechaLarga('2027-01-05'), '5 de enero de 2027')
})

test('la consulta del interruptor solo usa columnas que anon puede leer', () => {
  const mod = fs.readFileSync(path.join(__dirname, '../../tools/demo/modulo.js'), 'utf8')
  const url = mod.match(/'\/rest\/v1\/demo_control\?([^']*)'/)
  assert.ok(url, 'no se encontro la consulta a demo_control')
  const sql = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/20261203110000_demo_control.sql'), 'utf8')
  const permitidas = sql.match(/grant select \(([^)]*)\) on public\.demo_control to anon/)[1].split(',').map(s => s.trim())
  const usadas = []
  for (const par of url[1].split('&')) {
    const [k, v] = par.split('=')
    if (k === 'select') usadas.push(...v.split(','))
    else if (!['limit', 'order', 'offset'].includes(k)) usadas.push(k) // cualquier otro parametro es un filtro por columna
  }
  for (const c of usadas) assert.ok(permitidas.includes(c), `la demo consulta la columna "${c}", que anon no puede leer`)
})
