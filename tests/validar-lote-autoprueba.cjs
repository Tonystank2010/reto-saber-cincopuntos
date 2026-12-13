#!/usr/bin/env node
/* Autoprueba del validador de lotes (tools/validar-lote.cjs).
   Comprueba que el validador rechaza un lote malo y acepta uno bueno, para que
   npm test note si el validador se rompe. Uso: node tests/validar-lote-autoprueba.cjs */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')

const RAIZ = path.join(__dirname, '..')
const VALIDADOR = path.join(RAIZ, 'tools', 'validar-lote.cjs')
// Los lotes de prueba van a la carpeta temporal del sistema: si la ejecucion se
// corta, no quedan archivos sueltos en contenido/lotes ni en el repositorio.
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'validar-lote-autoprueba-'))
process.on('exit', () => { try { fs.rmSync(DIR, { recursive: true, force: true }) } catch (e) {} })
let fallos = 0

function validar (lote, nombre) {
  const f = path.join(DIR, nombre)
  fs.writeFileSync(f, JSON.stringify(lote, null, 1))
  return spawnSync(process.execPath, [VALIDADOR, f], { encoding: 'utf8' })
}
function check (nombre, ok, detalle) {
  if (ok) { console.log('  ✓ ' + nombre); return }
  fallos++
  console.log('  ✗ ' + nombre + (detalle ? '\n      ' + detalle : ''))
}

// 1. Lote malo: opciones repetidas y sin claves A-D.
const malo = [
  { a: 'Matemáticas', c: 'Numérico', d: 'facil', e: 'Autoprueba: ¿cuánto es dos más dos?', o: ['4', '4', '5', '6'], k: 'A', x: 'Dos más dos es cuatro.' }
]
const r1 = validar(malo, 'zz-autoprueba-malo.json')
check('rechaza un lote con opciones repetidas (exit 1)', r1.status === 1, 'exit ' + r1.status)
check('el rechazo nombra el defecto', /opciones repetidas/.test(r1.stdout), r1.stdout.trim())

// 2. Lote bueno: 5 preguntas, 4 opciones, las 4 claves, sin avisos.
const bueno = [
  { a: 'Matemáticas', c: 'Numérico', d: 'facil', e: 'Autoprueba: un tanque marca 7 grados bajo cero y sube 4 grados. ¿Qué marca ahora?', o: ['3 bajo cero', '4 bajo cero', '11 sobre cero', '3 sobre cero'], k: 'A', x: 'Subir 4 grados desde 7 bajo cero deja 3 grados bajo cero.' },
  { a: 'Matemáticas', c: 'Aleatorio', d: 'media', e: 'Autoprueba: en una caja hay 5 fichas rojas y 3 verdes. ¿Cuál es la probabilidad de sacar una verde?', o: ['Cinco de ocho', 'Tres de cinco', 'Una de ocho', 'Tres de ocho'], k: 'D', x: 'Hay 8 fichas y 3 son verdes, así que la probabilidad es tres de ocho.' },
  { a: 'Lectura crítica', c: 'Textual', d: 'media', e: 'Autoprueba: lea el aviso. «Por reparación, el ascensor no funciona hasta el lunes.» ¿Qué informa el aviso?', o: ['Que el ascensor se dañó el lunes', 'Que el ascensor no se puede usar', 'Que la reparación ya terminó', 'Que hay que subir a pie siempre'], k: 'B', x: 'El aviso dice que el ascensor no funciona hasta el lunes, o sea que no se puede usar por ahora.' },
  { a: 'Ciencias naturales', c: 'Indagación', d: 'facil', e: 'Autoprueba: una planta se riega con agua salada durante dos semanas. ¿Qué es más probable que ocurra?', o: ['Que florezca más rápido', 'Que pierda agua y se marchite', 'Que crezca el doble', 'Que cambie de color el tallo'], k: 'B', x: 'El exceso de sal dificulta que la raíz tome agua, y la planta se marchita.' },
  { a: 'Sociales', c: 'Multicultural', d: 'dificil', e: 'Autoprueba: dos comunidades vecinas comparten un río. ¿Qué acuerdo reduce mejor los conflictos por el agua?', o: ['Que cada una use el río sin avisar', 'Que la de más dinero decida todo', 'Que ambas fijen turnos y cupos de uso', 'Que se prohíba usar el río'], k: 'C', x: 'Fijar turnos y cupos de común acuerdo reparte el uso del río y evita peleas.' }
]
const r2 = validar(bueno, 'zz-autoprueba-bueno.json')
const avisos = (r2.stdout || '').split('\n').filter(l => l.startsWith('AVISO'))
check('acepta un lote correcto (exit 0)', r2.status === 0, 'exit ' + r2.status + '\n' + r2.stdout.trim())
check('el lote correcto no genera avisos', avisos.length === 0, avisos.join('\n'))

console.log('\n' + (fallos ? 'autoprueba del validador FALLA: ' + fallos + ' de 4' : 'autoprueba del validador OK (4 comprobaciones)'))
process.exit(fallos ? 1 : 0)
