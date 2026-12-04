// Detector de claves del banco curado (public/juego/banco-rs68.js).
// Falla si encuentra señales de una clave mal marcada o de una pregunta mal armada:
//  1. La pregunta no tiene exactamente las opciones A, B, C y D, o la respuesta no es una de ellas.
//  2. Dos opciones tienen el mismo texto.
//  3. La explicación de la opción correcta la describe como un error.
//  4. La explicación de una opción incorrecta la presenta como la correcta, o la explicación general
//     de la pregunta corresponde a una opción incorrecta (clave cruzada: así se detectan las 125
//     claves intercambiadas del PR 165).
//  5. Una letra es la respuesta correcta en más del 35 % de las preguntas de un examen.
//  6. La opción correcta es la más larga en el 35 % o más del banco (pista de longitud).
//     Mientras no termine la tarea T3 es solo un aviso; con LONGITUD_ESTRICTA=1 falla.
//  7. La respuesta correcta de una pregunta ya registrada cambió respecto a tests/claves-banco.json
//     (huella del texto de la opción correcta), o hay preguntas nuevas sin registrar.
// Uso: node tests/claves-banco.cjs [ruta-del-banco]
//      node tests/claves-banco.cjs --registrar        registra solo las preguntas nuevas
//      node tests/claves-banco.cjs --registrar-todo   registra también claves cambiadas a propósito
// Un PR que cambie claves ya registradas debe explicar por qué en su descripción.
const fs = require('fs')
const path = require('path')

const crypto = require('crypto')
const args = process.argv.slice(2)
const modo = args.includes('--registrar-todo') ? 'todo' : args.includes('--registrar') ? 'nuevas' : ''
const archivo = args.find(a => !a.startsWith('--')) || path.join(__dirname, '..', 'public', 'juego', 'banco-rs68.js')
const HUELLAS = path.join(__dirname, 'claves-banco.json')
const huella = q => crypto.createHash('sha1').update(String(q.opciones.find(o => o.id === q.respuesta).texto).trim()).digest('hex').slice(0, 12)
const BANK = new Function(fs.readFileSync(archivo, 'utf8') + ';return BANK')()

// Frases que, en la explicación de la opción correcta, delatan que en realidad es un error.
const DICE_ERROR = [
  /\bporque se (sumó|restó|usó|multiplicó|dividió|olvidó|confundió|invirtió)\b/i,
  /\bsin base\b/i, /\ben exceso\b/i, /\bno se obtiene\b/i, /\bno resulta de\b/i,
  /^(es )?incorrect[ao]\b/i, /^error\b/i, /\bno es (la respuesta|correct[ao])\b/i,
  /\bse aparta del punto\b/i, /\bno se sostiene\b/i,
  /\bdoes not fit\b/i, /\bis wrong\b/i, /^incorrect\b/i
]
// Frases que, en la explicación de una opción incorrecta, la presentan como la correcta.
const DICE_CORRECTA = [/^correct[oa]\b/i, /^es la (respuesta|opción) correcta\b/i, /^esta es la respuesta\b/i, /^this is the correct\b/i]

const norm = s => String(s || '').toLowerCase().replace(/[«»"“”.,;:¿?¡!()]/g, '').replace(/\s+/g, ' ').trim()
const LETRAS = ['A', 'B', 'C', 'D']
const errores = []
const porExamen = {}
let correctaMasLarga = 0

for (const q of BANK) {
  const ids = (q.opciones || []).map(o => o.id)
  if (ids.length !== 4 || LETRAS.some(l => !ids.includes(l))) { errores.push(`${q.id}: opciones ${ids.join(',')} (se esperan A, B, C y D)`); continue }
  if (!LETRAS.includes(q.respuesta)) { errores.push(`${q.id}: respuesta «${q.respuesta}» no es A, B, C ni D`); continue }
  // Se compara respetando mayúsculas: hay preguntas de ortografía cuyas opciones solo difieren en ellas.
  const textos = q.opciones.map(o => String(o.texto).trim())
  if (new Set(textos).size !== 4) errores.push(`${q.id}: hay opciones con el mismo texto`)
  for (const o of q.opciones) {
    const why = String(o.why || '').trim()
    if (o.id === q.respuesta && DICE_ERROR.some(re => re.test(why))) errores.push(`${q.id}: la correcta (${o.id}) se explica como error: «${why.slice(0, 80)}»`)
    if (o.id !== q.respuesta && DICE_CORRECTA.some(re => re.test(why))) errores.push(`${q.id}: la opción ${o.id} es incorrecta pero su explicación dice que es la correcta: «${why.slice(0, 80)}»`)
  }
  // Clave cruzada: la explicación general debe hablar de la opción correcta, no de otra.
  const exp = String(q.explicacion || ''), expN = norm(exp)
  const correcta = q.opciones.find(o => o.id === q.respuesta)
  const otras = q.opciones.filter(o => o.id !== q.respuesta)
  const conWhyOtra = otras.find(o => String(o.why || '').trim().length > 15 && exp.includes(String(o.why).trim()))
  if (conWhyOtra) errores.push(`${q.id}: la explicación general es la de la opción ${conWhyOtra.id}, no la de la correcta (${q.respuesta}): ¿clave cruzada?`)
  else {
    const mencionaCorrecta = (correcta.why && exp.includes(String(correcta.why).trim())) || (norm(correcta.texto).length >= 3 && expN.includes(norm(correcta.texto)))
    const otraMencionada = otras.find(o => norm(o.texto).length >= 3 && expN.includes(norm(o.texto)))
    if (!mencionaCorrecta && otraMencionada) errores.push(`${q.id}: la explicación general menciona la opción ${otraMencionada.id} y no la correcta (${q.respuesta}): ¿clave cruzada?`)
  }
  const ex = q.examen || 'sin examen'
  porExamen[ex] = porExamen[ex] || { total: 0, A: 0, B: 0, C: 0, D: 0 }
  porExamen[ex].total++
  porExamen[ex][q.respuesta]++
  const largoCorrecta = q.opciones.find(o => o.id === q.respuesta).texto.length
  if (q.opciones.every(o => o.id === q.respuesta || o.texto.length < largoCorrecta)) correctaMasLarga++
}

for (const [ex, c] of Object.entries(porExamen)) {
  for (const l of LETRAS) {
    const p = c[l] / c.total
    if (p > 0.35) errores.push(`${ex}: la letra ${l} es la correcta en el ${(p * 100).toFixed(1)} % de las preguntas (máximo 35 %)`)
  }
}
// Huellas de las claves
let registro = {}
try { registro = JSON.parse(fs.readFileSync(HUELLAS, 'utf8')) } catch (_) { registro = {} }
const nuevas = [], cambiadas = []
for (const q of BANK) {
  if (!q.opciones || !q.opciones.find(o => o.id === q.respuesta)) continue
  const h = huella(q)
  if (!(q.id in registro)) nuevas.push(q.id)
  else if (registro[q.id] !== h) cambiadas.push(q.id)
}
if (modo) {
  for (const q of BANK) if (q.opciones && q.opciones.find(o => o.id === q.respuesta) && (!(q.id in registro) || modo === 'todo')) registro[q.id] = huella(q)
  const orden = Object.fromEntries(Object.keys(registro).sort().map(k => [k, registro[k]]))
  fs.writeFileSync(HUELLAS, JSON.stringify(orden, null, 0).replace(/,"/g, ',\n"') + '\n')
  console.log(`claves-banco: registradas ${nuevas.length} nuevas` + (modo === 'todo' ? ` y ${cambiadas.length} cambiadas` : '') + ' en tests/claves-banco.json')
  if (modo === 'nuevas' && cambiadas.length) console.log(`  (${cambiadas.length} claves cambiadas siguen sin registrar; usa --registrar-todo si el cambio es intencional)`)
  process.exit(0)
}
cambiadas.forEach(id => errores.push(`${id}: la respuesta correcta cambió respecto a tests/claves-banco.json. Si es intencional, corre «node tests/claves-banco.cjs --registrar-todo» y explica el cambio en el PR`))
if (nuevas.length) errores.push(`${nuevas.length} pregunta(s) nueva(s) sin registrar (${nuevas.slice(0, 5).join(', ')}${nuevas.length > 5 ? '…' : ''}): revísalas una por una y corre «node tests/claves-banco.cjs --registrar»`)

const pLargo = correctaMasLarga / BANK.length
const avisos = []
if (pLargo >= 0.35) (process.env.LONGITUD_ESTRICTA === '1' ? errores : avisos).push(`La opción correcta es la más larga en el ${(pLargo * 100).toFixed(1)} % del banco (debe ser menos del 35 %)`)

const resumen = Object.entries(porExamen).map(([ex, c]) => `${ex}: ${LETRAS.map(l => l + ' ' + c[l]).join(' · ')}`).join('\n  ')
if (errores.length) {
  console.error(`claves-banco: ${errores.length} problema(s)\n- ` + errores.slice(0, 50).join('\n- ') + (errores.length > 50 ? `\n… y ${errores.length - 50} más` : ''))
  process.exit(1)
}
avisos.forEach(a => console.warn('AVISO: ' + a))
console.log(`claves-banco: OK (${BANK.length} preguntas; correcta más larga en el ${(pLargo * 100).toFixed(1)} %)\n  ${resumen}`)
