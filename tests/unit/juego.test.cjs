/* v99: pruebas unitarias de funciones puras del juego canonico (public/juego/Reto-Saber.html).
   Extrae cada funcion del HTML tal como esta y la evalua aislada en un contexto vm. */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const HTML = fs.readFileSync(path.join(__dirname, '../../public/juego/Reto-Saber.html'), 'utf8')
function linea (inicio) {
  const l = HTML.split('\n').find(x => x.startsWith(inicio))
  assert.ok(l, 'no se encontro en el juego: ' + inicio)
  return l
}
// Contexto con las funciones del juego que se prueban (las mismas lineas del archivo).
const ctx = vm.createContext({ window: { crypto: globalThis.crypto }, crypto: globalThis.crypto, TextEncoder, Math, Date, String })
vm.runInContext([
  linea('const esc='),
  linea('const U=()=>DB.users[DB.cur],day='),
  linea('const shuf='),
  linea('const r=(a,b)=>'),
  linea('async function H(p,s)'),
  HTML.split('\n')[HTML.split('\n').indexOf(linea('async function H(p,s)')) + 1],
  linea('async function H2('),
  linea('const phNueva='),
  'this.esc=esc;this.day=day;this.wk=wk;this.dow=dow;this.shuf=shuf;this.r=r;this.H=H;this.H2=H2;this.phNueva=phNueva;'
].join('\n'), ctx)

test('esc escapa los cinco caracteres peligrosos de HTML', () => {
  assert.equal(ctx.esc('<img src=x onerror="a">'), '&lt;img src=x onerror=&quot;a&quot;&gt;')
  assert.equal(ctx.esc("a & b 'c'"), 'a &amp; b &#39;c&#39;')
  assert.equal(ctx.esc(42), '42')
  assert.equal(ctx.esc(''), '')
})

test('esc no deja ninguna etiqueta abierta con cualquier entrada', () => {
  for (let i = 0; i < 500; i++) {
    let s = ''
    for (let j = 0; j < 20; j++) s += String.fromCharCode(32 + Math.floor(Math.random() * 95))
    assert.doesNotMatch(ctx.esc(s), /[<>"']/)
  }
})

test('day, wk y dow son coherentes con la hora UTC', () => {
  const d = ctx.day()
  assert.equal(d, Math.floor(Date.now() / 864e5))
  assert.equal(ctx.wk(), Math.floor((d + 3) / 7))
  assert.ok(ctx.dow() >= 0 && ctx.dow() <= 6)
})

test('shuf devuelve una permutacion sin perder ni repetir elementos', () => {
  const a = Array.from({ length: 50 }, (_, i) => i)
  const b = ctx.shuf(a)
  assert.equal(b.length, a.length)
  assert.deepEqual([...b].sort((x, y) => x - y), a)
  assert.deepEqual(a, Array.from({ length: 50 }, (_, i) => i), 'no modifica el arreglo original')
})

test('r(a,b) siempre queda dentro del rango, incluidos los extremos', () => {
  const vistos = new Set()
  for (let i = 0; i < 2000; i++) {
    const x = ctx.r(3, 7)
    assert.ok(Number.isInteger(x) && x >= 3 && x <= 7)
    vistos.add(x)
  }
  assert.equal(vistos.size, 5)
})

test('la contrasena se guarda con PBKDF2 (256 bits), distinta por sal y determinista', async () => {
  const a = await ctx.H2('Clave123', 'sal-a')
  assert.match(a, /^p2\.[0-9a-f]{64}$/, 'formato p2.<hex>: version 2 (PBKDF2) y 256 bits')
  assert.equal(await ctx.H2('Clave123', 'sal-a'), a)
  assert.notEqual(await ctx.H2('Clave123', 'sal-b'), a)
  assert.notEqual(await ctx.H2('Clave124', 'sal-a'), a)
  assert.equal(await ctx.phNueva('Clave123', 'sal-a'), a, 'las cuentas nuevas usan PBKDF2')
  assert.ok(!a.includes('Clave123'))
})
