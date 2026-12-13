#!/usr/bin/env node
/* Valida los entregables de auditoria psicometrica.
   Uso:
     node tools/validar-auditoria.cjs                 valida los lotes y el banco original
     node tools/validar-auditoria.cjs a.json b.json   valida solo esos entregables
   Parte 1: contenido/auditoria contra contenido/lotes (Saber 11 por temas).
   Parte 2: contenido/auditoria-saber-pro contra contenido/banco-original/<prueba>/<area>.json.
   Revisa: cobertura, orden, clave correcta, opciones, campos obligatorios y justificaciones.
   No verifica que el contenido pedagogico sea correcto: eso lo hace el revisor humano. */
const fs = require('fs'), path = require('path')

const RAIZ = path.join(__dirname, '..')
const LOTES = path.join(RAIZ, 'contenido', 'lotes')
const AUDITORIA = path.join(RAIZ, 'contenido', 'auditoria')
const BANCO = path.join(RAIZ, 'contenido', 'banco-original')
const AUDITORIA_BANCO = path.join(RAIZ, 'contenido', 'auditoria-saber-pro')

const CAMPOS = ['id_pregunta', 'examen', 'tipo_modulo', 'modulo_materia', 'grupo_referencia',
  'competencia', 'afirmacion', 'evidencia', 'nivel_dificultad', 'enunciado', 'opciones',
  'respuesta_correcta', 'justificacion', 'estado_evaluacion']
const EXAMS = ['Saber 11', 'Saber Pro', 'Saber TyT']
const NIVELES = ['Fácil', 'Medio', 'Difícil']
const ESTADOS = ['Aprobado', 'Requiere ajuste', 'Rechazado']
const NIVEL_LOTE = { facil: 'Fácil', media: 'Medio', dificil: 'Difícil' }
const CLAVES = ['A', 'B', 'C', 'D']

/* Una justificacion corta se acepta si es numerica: «60 de 400 = 15 %» o «70 → 95 → 130.».
   Sin numeros ni operacion, se sigue exigiendo el minimo de 20 caracteres. */
const esNumerica = s => /\d/.test(s) && (/[=→×÷%]/.test(s) || /\d\s*[+\-*/]\s*\d/.test(s))
const justificacionCorta = s => !s || (String(s).trim().length < 20 && !esNumerica(String(s)))

/* Mapa prefijo del id_pregunta -> carpeta y nombres del banco original. */
const PRUEBAS = {
  S11: { carpeta: 'saber11', examen: 'Saber 11', areas: { LC: 'lectura-critica', MAT: 'matematicas', SOC: 'sociales-ciudadanas', CN: 'ciencias-naturales', IN: 'ingles' } },
  SPRO: { carpeta: 'saber-pro', examen: 'Saber Pro', areas: { LC: 'lectura-critica', RC: 'razonamiento-cuantitativo', CC: 'competencias-ciudadanas', CE: 'comunicacion-escrita', IN: 'ingles' } },
  TYT: { carpeta: 'saber-tyt', examen: 'Saber TyT', areas: { LC: 'lectura-critica', RC: 'razonamiento-cuantitativo', CC: 'competencias-ciudadanas', CE: 'comunicacion-escrita', IN: 'ingles' } }
}

const errs = [], avisos = []
const rutas = process.argv.slice(2)

let salidaOk = true

/* ---------- Parte 1: entregables de lotes ---------- */
function validarLotes() {
  // Con archivos indicados solo se revisan los que estan en contenido/auditoria.
  const archivos = rutas.length
    ? rutas.map(r => path.resolve(r)).filter(r => path.dirname(r) === path.resolve(AUDITORIA))
    : (fs.existsSync(AUDITORIA) ? fs.readdirSync(AUDITORIA).filter(f => f.endsWith('.json')).map(f => path.join(AUDITORIA, f)) : [])
  if (!fs.existsSync(AUDITORIA)) { console.log('Lotes: no existe contenido/auditoria, se omite.'); return }
  if (!archivos.length) { console.log('Lotes: no hay entregables de auditoria.'); return }

  const conteoEstados = {}
  for (const ruta of archivos) {
    const nombre = path.basename(ruta)
    const loteRuta = path.join(LOTES, nombre)
    if (!fs.existsSync(loteRuta)) { errs.push(nombre + ': no existe el lote correspondiente en contenido/lotes'); continue }
    let audit, lote
    try { audit = JSON.parse(fs.readFileSync(ruta, 'utf8')) } catch (e) { errs.push(nombre + ': JSON no valido (' + e.message + ')'); continue }
    try { lote = JSON.parse(fs.readFileSync(loteRuta, 'utf8')) } catch (e) { errs.push(nombre + ': el lote no es JSON valido'); continue }
    if (!Array.isArray(audit)) { errs.push(nombre + ': el entregable debe ser un arreglo'); continue }
    if (audit.length !== lote.length) errs.push(nombre + ': ' + audit.length + ' preguntas auditadas y ' + lote.length + ' en el lote')

    audit.forEach((q, i) => {
      const t = nombre + ' [' + (q.id_pregunta || i + 1) + ']: '
      for (const c of CAMPOS) {
        if (q[c] === undefined || q[c] === null || q[c] === '') errs.push(t + 'falta ' + c)
      }
      const original = lote[i]
      if (!original) { errs.push(t + 'no hay pregunta equivalente en el lote'); return }
      if (!EXAMS.includes(q.examen)) errs.push(t + 'examen no reconocido: ' + q.examen)
      if (!NIVELES.includes(q.nivel_dificultad)) errs.push(t + 'nivel_dificultad invalido: ' + q.nivel_dificultad)
      if (q.nivel_dificultad !== NIVEL_LOTE[original.d]) avisos.push(t + 'nivel ' + q.nivel_dificultad + ' no coincide con "' + original.d + '" del lote')
      if (!ESTADOS.includes(q.estado_evaluacion)) errs.push(t + 'estado_evaluacion invalido: ' + q.estado_evaluacion)
      if (q.respuesta_correcta !== original.k) errs.push(t + 'respuesta_correcta ' + q.respuesta_correcta + ' y el lote dice ' + original.k)
      if (q.enunciado !== original.e) errs.push(t + 'el enunciado no coincide con el del lote')
      if (!q.opciones || typeof q.opciones !== 'object') { errs.push(t + 'opciones no es un objeto A-D'); return }
      CLAVES.forEach((k, j) => {
        if (q.opciones[k] !== original.o[j]) errs.push(t + 'la opcion ' + k + ' no coincide con la del lote')
      })
      if (Object.keys(q.opciones).length !== 4) errs.push(t + 'opciones debe tener exactamente A, B, C y D')
      const just = q.justificacion
      if (!just || typeof just !== 'object') errs.push(t + 'falta justificacion')
      else {
        if (justificacionCorta(just.correcta)) errs.push(t + 'justificacion.correcta vacia o muy corta (si es numerica, usa =, % o →)')
        if (justificacionCorta(just.distractores)) errs.push(t + 'justificacion.distractores vacia o muy corta (si es numerica, usa =, % o →)')
        if (/icfes/i.test(String(just.correcta) + ' ' + String(just.distractores) + ' ' + String(q.afirmacion))) avisos.push(t + 'menciona la marca Icfes')
      }
      if (q.estado_evaluacion !== 'Aprobado' && !q.observacion) avisos.push(t + 'estado "' + q.estado_evaluacion + '" sin observacion que lo explique')
      conteoEstados[q.estado_evaluacion] = (conteoEstados[q.estado_evaluacion] || 0) + 1
    })
  }

  const auditados = new Set(archivos.map(f => path.basename(f)))
  const sinAuditar = fs.existsSync(LOTES)
    ? fs.readdirSync(LOTES).filter(f => f.endsWith('.json') && !auditados.has(f)) : []
  console.log('Lotes: entregables', archivos.length, '| preguntas', Object.values(conteoEstados).reduce((a, b) => a + b, 0),
    '| estados', JSON.stringify(conteoEstados))
  if (sinAuditar.length) console.log('Lotes sin auditar (' + sinAuditar.length + '): ' + sinAuditar.map(f => f.replace(/^2026-\d\d-\d\d-/, '').replace(/\.json$/, '')).join(', '))
}

/* ---------- Parte 2: entregables del banco original ---------- */
const cacheAreas = new Map()
function cargarArea(carpeta, area) {
  const clave = carpeta + '/' + area
  if (cacheAreas.has(clave)) return cacheAreas.get(clave)
  const ruta = path.join(BANCO, carpeta, area + '.json')
  if (!fs.existsSync(ruta)) { errs.push('banco: no existe ' + path.relative(RAIZ, ruta)); cacheAreas.set(clave, null); return null }
  const j = JSON.parse(fs.readFileSync(ruta, 'utf8'))
  const items = []
  for (const b of j.bloques || []) for (const q of b.preguntas || []) items.push({ q, contexto: b.contexto })
  // El banco publica el area en dos archivos: base y ampliacion. La numeracion sigue ese orden.
  const ampliacion = path.join(BANCO, carpeta, 'ampliacion-' + area + '.json')
  if (fs.existsSync(ampliacion)) {
    const j2 = JSON.parse(fs.readFileSync(ampliacion, 'utf8'))
    for (const b of j2.bloques || []) for (const q of b.preguntas || []) items.push({ q, contexto: b.contexto })
  }
  const datos = { area: j.area, examen: j.prueba, items }
  cacheAreas.set(clave, datos)
  return datos
}

function validarBanco() {
  if (!fs.existsSync(AUDITORIA_BANCO)) { console.log('Banco: no existe contenido/auditoria-saber-pro, se omite.'); return }
  let archivos = fs.readdirSync(AUDITORIA_BANCO).filter(f => f.endsWith('.json')).map(f => path.join(AUDITORIA_BANCO, f))
  if (rutas.length) {
    archivos = archivos.filter(f => rutas.some(r => path.resolve(r) === path.resolve(f)))
    if (!archivos.length) { console.log('Banco: los archivos indicados no estan en contenido/auditoria-saber-pro.'); return }
  }
  if (!archivos.length) { console.log('Banco: no hay entregables.'); return }

  const conteoEstados = {}
  const idsVistos = new Map()
  const cubiertos = new Map() // 'carpeta/area' -> Set de indices
  let total = 0

  for (const ruta of archivos) {
    const nombre = path.basename(ruta)
    let audit
    try { audit = JSON.parse(fs.readFileSync(ruta, 'utf8')) } catch (e) { errs.push(nombre + ': JSON no valido (' + e.message + ')'); continue }
    if (!Array.isArray(audit)) { errs.push(nombre + ': el entregable debe ser un arreglo'); continue }
    if (!audit.length) { errs.push(nombre + ': el entregable esta vacio'); continue }

    const primera = String(audit[0].id_pregunta || '').match(/^([A-Z0-9]+)-([A-Z]+)-(\d{4})$/)
    if (!primera) { errs.push(nombre + ': id_pregunta invalido, se espera PREFIJO-AREA-NNNN (ej. SPRO-LC-0006)'); continue }
    const prueba = PRUEBAS[primera[1]]
    if (!prueba) { errs.push(nombre + ': prefijo de prueba desconocido: ' + primera[1]); continue }
    const area = prueba.areas[primera[2]]
    if (!area) { errs.push(nombre + ': codigo de area desconocido para ' + primera[1] + ': ' + primera[2]); continue }
    const datos = cargarArea(prueba.carpeta, area)
    if (!datos) continue

    const indices = new Set()
    audit.forEach((q, i) => {
      const t = nombre + ' [' + (q.id_pregunta || i + 1) + ']: '
      total++
      for (const c of CAMPOS) {
        if (q[c] === undefined || q[c] === null || q[c] === '') errs.push(t + 'falta ' + c)
      }
      if (!Array.isArray(q.flags)) errs.push(t + 'falta flags (puede ser una lista vacia)')
      if (!EXAMS.includes(q.examen)) errs.push(t + 'examen no reconocido: ' + q.examen)
      if (q.examen !== prueba.examen) errs.push(t + 'examen ' + q.examen + ' no corresponde a la prueba ' + prueba.examen)
      if (q.modulo_materia !== datos.area) errs.push(t + 'modulo_materia "' + q.modulo_materia + '" no coincide con el area "' + datos.area + '"')
      if (!NIVELES.includes(q.nivel_dificultad)) errs.push(t + 'nivel_dificultad invalido: ' + q.nivel_dificultad)
      if (!ESTADOS.includes(q.estado_evaluacion)) errs.push(t + 'estado_evaluacion invalido: ' + q.estado_evaluacion)

      const m = String(q.id_pregunta || '').match(/^([A-Z0-9]+)-([A-Z]+)-(\d{4})$/)
      if (!m) { errs.push(t + 'id_pregunta con formato invalido'); return }
      if (m[1] !== primera[1] || m[2] !== primera[2]) errs.push(t + 'el id mezcla pruebas o areas dentro del mismo archivo')
      const pos = parseInt(m[3], 10)
      if (idsVistos.has(q.id_pregunta)) errs.push(t + 'id_pregunta repetido, ya usado en ' + idsVistos.get(q.id_pregunta))
      else idsVistos.set(q.id_pregunta, nombre)
      if (pos < 1 || pos > datos.items.length) { errs.push(t + 'la posicion ' + pos + ' no existe en el banco (' + datos.items.length + ' preguntas)'); return }
      if (indices.has(pos)) errs.push(t + 'la posicion ' + pos + ' aparece dos veces en el archivo')
      indices.add(pos)

      const original = datos.items[pos - 1]
      if (q.enunciado !== original.q.e) errs.push(t + 'el enunciado no coincide con el del banco')
      if (!q.opciones || typeof q.opciones !== 'object') { errs.push(t + 'opciones no es un objeto A-D'); return }
      if (Object.keys(q.opciones).length !== 4) errs.push(t + 'opciones debe tener exactamente A, B, C y D')
      CLAVES.forEach((k, j) => {
        if (q.opciones[k] !== original.q.o[j]) errs.push(t + 'la opcion ' + k + ' no coincide con la del banco')
      })
      if (q.respuesta_correcta !== original.q.k) errs.push(t + 'respuesta_correcta ' + q.respuesta_correcta + ' y el banco dice ' + original.q.k)
      if (q.contexto !== original.contexto) errs.push(t + 'el contexto no coincide con el del banco')

      const just = q.justificacion
      if (!just || typeof just !== 'object') errs.push(t + 'falta justificacion')
      else {
        if (justificacionCorta(just.correcta)) errs.push(t + 'justificacion.correcta vacia o muy corta (si es numerica, usa =, % o →)')
        if (justificacionCorta(just.distractores)) errs.push(t + 'justificacion.distractores vacia o muy corta (si es numerica, usa =, % o →)')
        if (/icfes/i.test(String(just.correcta) + ' ' + String(just.distractores) + ' ' + String(q.afirmacion))) avisos.push(t + 'menciona la marca Icfes')
      }
      if (q.estado_evaluacion !== 'Aprobado' && !q.observacion) avisos.push(t + 'estado "' + q.estado_evaluacion + '" sin observacion que lo explique')
      conteoEstados[q.estado_evaluacion] = (conteoEstados[q.estado_evaluacion] || 0) + 1
    })

    const clave = prueba.carpeta + '/' + area
    if (!cubiertos.has(clave)) cubiertos.set(clave, new Set())
    for (const i of indices) cubiertos.get(clave).add(i)
  }

  console.log('Banco original: entregables', archivos.length, '| preguntas', total, '| estados', JSON.stringify(conteoEstados))
  for (const [clave, set] of cubiertos) {
    const [carpeta, area] = clave.split('/')
    const datos = cargarArea(carpeta, area)
    if (!datos) continue
    const faltan = datos.items.length - set.size
    console.log('  ' + clave + ': ' + set.size + '/' + datos.items.length + (faltan ? ' (faltan ' + faltan + ')' : ' (completo)'))
  }
}

/* ---------- Ejecucion ---------- */
if (rutas.length) {
  // Con archivos indicados se prueban las dos partes y solo pasa la que los reconoce.
  validarLotes()
  validarBanco()
} else {
  validarLotes()
  validarBanco()
}

avisos.forEach(a => console.log('AVISO ' + a))
errs.forEach(e => console.log('ERROR ' + e))
console.log(errs.length ? '\nRechazado: ' + errs.length + ' error(es).' : '\nAuditoria coherente con el banco y los lotes.')
process.exit(errs.length ? 1 : 0)
