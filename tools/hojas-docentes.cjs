// T8: genera las hojas de revisión para los docentes, una por examen, a partir de la muestra de
// docs/planeacion/HOJA-REVISION-BANCO.md (mismos IDs y mismo orden). El texto de cada pregunta se
// toma del banco actual, así la hoja nunca muestra una versión vieja.
// Las hojas NO muestran la clave: las claves van en ANEXO-CLAVES.md, solo para la dueña.
// Uso: node tools/hojas-docentes.cjs           (escribe docs/piloto/revision/*.md)
//      node tools/hojas-docentes.cjs --check   (falla si las hojas no están al día con el banco)
const fs = require('fs')
const path = require('path')
const RAIZ = path.join(__dirname, '..')
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const SALIDA = path.join(RAIZ, 'docs/piloto/revision')

// Muestra: IDs por examen, en el orden de la hoja maestra
const maestra = leer('docs/planeacion/HOJA-REVISION-BANCO.md')
const muestra = {}
let examen = null
for (const linea of maestra.split('\n')) {
  const h = linea.match(/^## (Saber 11|Saber Pro|Saber TyT) \(/)
  if (h) { examen = h[1]; muestra[examen] = []; continue }
  const q = linea.match(/^### \d+\. `([^`]+)`/)
  if (q && examen) muestra[examen].push(q[1])
}

// Bancos actuales, normalizados a {id, area, contexto, enunciado, opciones[4], clave}
const ventana = {}
new Function('window', leer('public/juego/banco-original.js'))(ventana)
const BANK = new Function(leer('public/juego/banco-rs68.js') + ';return BANK')()
const porId = {}
for (const q of ventana.RS97BANCO) porId[q.id] = { id: q.id, area: q.a, contexto: q.ctx || '', enunciado: q.e, opciones: q.o, clave: q.k }
for (const q of BANK) porId[q.id] = { id: q.id, area: q.area, contexto: '', enunciado: q.enunciado, opciones: ['A', 'B', 'C', 'D'].map(l => q.opciones.find(o => o.id === l).texto), clave: q.respuesta }

const ARCHIVO = { 'Saber 11': 'HOJA-SABER-11.md', 'Saber Pro': 'HOJA-SABER-PRO.md', 'Saber TyT': 'HOJA-SABER-TYT.md' }
const cita = t => String(t).split('\n').map(l => '> ' + l).join('\n')
const archivos = {}

for (const [ex, ids] of Object.entries(muestra)) {
  const faltan = ids.filter(id => !porId[id])
  if (faltan.length) { console.error(`hojas-docentes: ${ex}: no están en el banco: ${faltan.join(', ')}`); process.exit(1) }
  const partes = [
    `# Hoja de revisión · ${ex}`,
    '',
    `Gracias por ayudarnos a revisar el banco de práctica de Reto 5aber. Esta hoja tiene **${ids.length} preguntas** de ${ex}, de todas sus áreas.`,
    '',
    '**Docente:** ______________________________   **Área que enseña:** ____________________   **Fecha:** ____________',
    '',
    '## Cómo marcar',
    '',
    '- Resuelva cada pregunta como lo haría un estudiante y marque **una sola** columna:',
    '  - **Correcta:** la pregunta está bien y tiene una sola respuesta defendible.',
    '  - **Ambigua:** dos opciones se pueden defender, o el enunciado se presta a confusión.',
    '  - **Error:** ninguna opción es correcta, hay un dato equivocado o el enunciado tiene una falla grave.',
    '- En **Respuesta que eligió** anote la letra que usted marcaría. En **Comentario** explique por qué, si marcó Ambigua o Error.',
    '- La hoja no trae las respuestas a propósito: así su revisión no se deja llevar por la clave.',
    '- Si una pregunta es difícil de entender aunque esté bien, anótelo también.',
    '',
    '---',
    ''
  ]
  ids.forEach((id, i) => {
    const q = porId[id]
    partes.push(`### ${i + 1}. ${q.area} · \`${id}\``, '')
    if (q.contexto) partes.push(cita(q.contexto), '>')
    partes.push(cita(q.enunciado), '')
    q.opciones.forEach((o, j) => partes.push(`- ${'ABCD'[j]}) ${o}`))
    partes.push('', '| Correcta | Ambigua | Error | Respuesta que eligió | Comentario |', '|---|---|---|---|---|', '| ☐ | ☐ | ☐ | | |', '')
  })
  partes.push('---', '', '**Comentarios generales sobre el banco:**', '', '', '', 'Devuelva esta hoja por correo o con una foto de cada página. ¡Gracias!', '')
  archivos[ARCHIVO[ex]] = partes.join('\n')
}

// Anexo de claves: solo para la dueña (no se envía a los docentes)
const anexo = [
  '# Anexo de claves · hojas de revisión docente',
  '',
  '**Solo para la dueña. No enviar a los docentes.** Sirve para comparar la «Respuesta que eligió» de cada hoja con la clave del banco.',
  '',
  'Si un docente elige otra respuesta o marca Ambigua/Error, revisar la pregunta antes de cambiar la clave: todo cambio de clave pasa por `node tests/claves-banco.cjs --registrar-todo` y se explica en el PR.',
  ''
]
for (const [ex, ids] of Object.entries(muestra)) {
  anexo.push(`## ${ex}`, '', '| # | ID | Área | Clave |', '|---|---|---|---|')
  ids.forEach((id, i) => anexo.push(`| ${i + 1} | \`${id}\` | ${porId[id].area} | ${porId[id].clave} |`))
  anexo.push('')
}
archivos['ANEXO-CLAVES.md'] = anexo.join('\n')

if (process.argv.includes('--check')) {
  // Windows: los archivos del repositorio pueden tener CRLF y el generador escribe LF.
  const sinCR = s => s.replace(/\r\n/g, '\n')
  const viejas = Object.entries(archivos).filter(([f, t]) => { try { return sinCR(fs.readFileSync(path.join(SALIDA, f), 'utf8')) !== sinCR(t) } catch (e) { return true } }).map(([f]) => f)
  if (viejas.length) { console.error('hojas-docentes: no están al día con el banco: ' + viejas.join(', ') + '. Corre «node tools/hojas-docentes.cjs».'); process.exit(1) }
  console.log('hojas-docentes: al día')
} else {
  fs.mkdirSync(SALIDA, { recursive: true })
  for (const [f, t] of Object.entries(archivos)) fs.writeFileSync(path.join(SALIDA, f), t)
  console.log('hojas-docentes: ' + Object.entries(muestra).map(([ex, ids]) => `${ex} ${ids.length}`).join(' · ') + ' → docs/piloto/revision/')
}
