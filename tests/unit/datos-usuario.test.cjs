/* Simulación de fallas 4-dic: pruebas unitarias de normU (Reto-Saber.html), que repara datos de
   usuario dañados antes de pintar el juego, y del aviso cuando el banco no carga. */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const HTML = fs.readFileSync(path.join(__dirname, '../../public/juego/Reto-Saber.html'), 'utf8')
const L = HTML.split('\n')
const linea = inicio => { const l = L.find(x => x.startsWith(inicio)); assert.ok(l, 'no se encontro: ' + inicio); return l }
const ctx = vm.createContext({ Math, Date, Object, Array, isFinite })
vm.runInContext([
  'let DB={users:{},cur:null};',
  linea('const U=()=>DB.users[DB.cur],day='),
  linea('const mkU='),
  linea('function normU('),
  'this.mkU=mkU;this.normU=normU;'
].join('\n'), ctx)

test('normU no cambia un usuario sano', () => {
  const u = ctx.mkU('Ana', 'ana@x.co', '11')
  u.xp = 120; u.done = { 'Matemáticas|L|0': 1 }; u.rev = [{ q: { id: 'x' } }]
  const copia = JSON.stringify(u)
  assert.equal(JSON.stringify(ctx.normU(u)), copia)
})

test('normU repara números, objetos y listas dañados', () => {
  const u = ctx.normU({ name: 'B', xp: 'abc', v: null, wxp: '15', done: null, rev: 'x', cu: 7, hist: {}, cuf: [] })
  assert.equal(u.xp, 0)
  assert.equal(u.v, 5)
  assert.equal(u.wxp, 15)
  assert.deepEqual(JSON.parse(JSON.stringify(u.done)), {})
  assert.ok(Array.isArray(u.rev) && Array.isArray(u.hist))
  assert.deepEqual(JSON.parse(JSON.stringify(u.cu)), { e: 0 })
  assert.ok(!Array.isArray(u.cuf) && typeof u.cuf === 'object')
  assert.equal(u.name, 'B')
})

test('normU conserva campos que no conoce (versiones nuevas del juego)', () => {
  const u = ctx.normU({ campoNuevo: { a: 1 }, pf: 'pocas' })
  assert.deepEqual(JSON.parse(JSON.stringify(u.campoNuevo)), { a: 1 })
  assert.equal(u.pf, 'pocas')
})

test('el juego avisa y ofrece reintentar si el banco no carga', () => {
  const i = HTML.indexOf('<script src="banco-rs68.js"></script>')
  assert.ok(i > 0)
  const siguiente = HTML.slice(i, i + 1500)
  assert.match(siguiente, /if\(typeof BANK==='undefined'\)/)
  assert.match(siguiente, /No pudimos cargar las preguntas/)
  assert.match(siguiente, /role','alert'/)
  assert.match(siguiente, /location\.reload\(\)/)
})
