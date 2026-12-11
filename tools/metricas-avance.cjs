#!/usr/bin/env node
/* Metricas de avance de Reto 5aber para el tablero de supervision.
   Lee el repositorio (bancos, pruebas, planes) y escribe cuatro JSON {rows, meta}:
     <salida>/criterios.json  un criterio verificable por fila, con su logro 0..1
     <salida>/preguntas.json  preguntas por examen y area en cada banco
     <salida>/historial.json  avance por pilar y dia (suma el dia al historial previo)
     <salida>/pendientes.json tareas sin hacer de los planes y de TAREAS.md, con responsable
   Uso: node tools/metricas-avance.cjs [carpeta-salida] [historial-previo.json]
   FECHA=AAAA-MM-DD fija el dia del historial (por defecto, hoy en Colombia).
   No toca la red salvo `npm audit` (si falla, ese criterio queda "sin dato"). */
'use strict'
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const RAIZ = path.join(__dirname, '..')
const SALIDA = path.resolve(process.argv[2] || path.join(RAIZ, 'metricas'))
const leer = p => (fs.existsSync(path.join(RAIZ, p)) ? fs.readFileSync(path.join(RAIZ, p), 'utf8') : '')
const listar = d => (fs.existsSync(path.join(RAIZ, d)) ? fs.readdirSync(path.join(RAIZ, d)) : [])
const existe = p => fs.existsSync(path.join(RAIZ, p))
const correr = cmd => {
  try { return { ok: true, out: execSync(cmd, { cwd: RAIZ, stdio: 'pipe', timeout: 240000 }).toString() } } catch (e) { return { ok: false, out: String((e.stdout || '') + (e.stderr || '')) } }
}

const EXAMENES = {
  'Saber 11': ['Lectura Crítica', 'Matemáticas', 'Sociales y Ciudadanas', 'Ciencias Naturales', 'Inglés'],
  'Saber Pro': ['Lectura Crítica', 'Razonamiento Cuantitativo', 'Competencias Ciudadanas', 'Comunicación Escrita', 'Inglés'],
  'Saber TyT': ['Lectura Crítica', 'Razonamiento Cuantitativo', 'Competencias Ciudadanas', 'Comunicación Escrita', 'Inglés']
}
// En el banco rotativo Competencias Ciudadanas comparte fabrica con Sociales y Ciudadanas.
const AREA_ROTATIVO = a => (a === 'Competencias Ciudadanas' ? 'Sociales y Ciudadanas' : a)
const META_ORIGINAL = 60 // preguntas originales por area
const META_CURADO = 100 // preguntas curadas con explicacion de cada opcion

/* ---------- bancos ---------- */
const html = leer('public/juego/Reto-Saber.html')
global.window = global
global.NIV = ['Básico', 'Intermedio', 'Avanzado']
global.shuf = a => a
global.BANK = []
global.U = () => ({})
global.save = () => {}
const modV21 = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('v21: banco rotativo'))
if (modV21) { try { (0, eval)(modV21) } catch (e) {} }
const cuota = (global.RS10K && global.RS10K.cuota) || {}
try { (0, eval)(leer('public/juego/banco-original.js')) } catch (e) {}
const original = global.RS97BANCO || []
let curado = []
try { curado = (0, eval)(leer('public/juego/banco-rs68.js').replace(/^const BANK=/m, 'BANK=') + ';BANK') || [] } catch (e) {}

const preguntas = []
for (const [ex, areas] of Object.entries(EXAMENES)) {
  for (const a of areas) {
    preguntas.push({
      examen: ex,
      area: a,
      banco_rotativo: cuota[AREA_ROTATIVO(a)] || 0,
      banco_original: original.filter(q => q.p === ex && q.a === a).length,
      banco_curado: curado.filter(q => q.examen === ex && q.area === a).length
    })
  }
}

/* ---------- planes y tareas ---------- */
const planAgentes = existe('docs/planeacion/PLAN-ACCION-AGENTES.md') ? leer('docs/planeacion/PLAN-ACCION-AGENTES.md') : ''
const planSemanas = existe('docs/planeacion/PLAN-SEMANAS-2026-12.md') ? leer('docs/planeacion/PLAN-SEMANAS-2026-12.md') : ''
const tareas = existe('docs/planeacion/TAREAS.md') ? leer('docs/planeacion/TAREAS.md') : ''
const marcada = (txt, clave) => { const m = txt.match(new RegExp('^- \\[([ x])\\] \\*\\*' + clave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'm')); return m ? (m[1] === 'x' ? 1 : 0) : null }
const tareaHecha = id => { const m = tareas.match(new RegExp('^\\| ' + id + ' \\|[^|]*\\| ([^|]+) \\|', 'm')); return m ? (m[1].trim() === 'Hecho' ? 1 : 0) : null }

/* ---------- pruebas ---------- */
const seg = existe('tests/seguridad.cjs') ? correr('node tests/seguridad.cjs') : { ok: false, out: '' }
const segOk = (seg.out.match(/✓/g) || []).length
const segMal = (seg.out.match(/✗/g) || []).length
const audit = correr('npm audit --json --omit=dev')
let vulns = null
try { const j = JSON.parse(audit.out); vulns = j.metadata && j.metadata.vulnerabilities ? j.metadata.vulnerabilities.total : null } catch (e) {}
const unitArch = listar('tests/unit').filter(f => f.endsWith('.test.cjs'))
const unit = unitArch.length ? correr('node --test ' + listar('tests/unit').filter(f => f.endsWith('.test.cjs')).map(f => 'tests/unit/' + f).join(' ')) : { ok: false, out: '' }
const unitPass = +((unit.out.match(/# pass (\d+)/) || [])[1] || 0)
const unitFail = +((unit.out.match(/# fail (\d+)/) || [])[1] || 0)
const bloques = (existe('tests/v63-bloques.cjs') && correr('node tests/v63-bloques.cjs').ok)
const unicidad = (existe('tests/v21-unicidad.cjs') && correr('node tests/v21-unicidad.cjs').ok)
const rutas = (existe('tests/github-pages-paths.cjs') && correr('node tests/github-pages-paths.cjs').ok)
const reglas = existe('tests/push-reglas.cjs') ? correr('node tests/push-reglas.cjs').ok : false
const contraste = existe('tools/contraste.cjs') && correr('node tools/contraste.cjs').ok
const e2e = listar('tests/e2e').filter(f => f.endsWith('.spec.js'))
const e2eTests = e2e.reduce((n, f) => n + (fs.readFileSync(path.join(RAIZ, 'tests/e2e', f), 'utf8').match(/^\s*test\(/gm) || []).length, 0)

/* ---------- interfaz ---------- */
let manifest = {}
try { manifest = JSON.parse(leer('public/manifest.json')) } catch (e) {}
const atajosOk = (manifest.shortcuts || []).length > 0 && manifest.shortcuts.every(s => /juego\/Reto-Saber\.html/.test(s.url))
const landing = leer('public/landing.html')

/* ---------- criterios ---------- */
const filas = []
const C = (pilar, criterio, logro, evidencia, meta = '') => filas.push({
  pilar, criterio, logro: logro === null ? null : Math.max(0, Math.min(1, Math.round(logro * 1000) / 1000)),
  estado: logro === null ? 'Sin dato' : logro >= 1 ? 'Cumple' : logro > 0 ? 'Parcial' : 'Pendiente', evidencia, meta
})
const frac = (n, d) => (d ? n / d : 0)

for (const ex of Object.keys(EXAMENES)) {
  const p = preguntas.filter(r => r.examen === ex)
  C(ex, 'Banco rotativo en las 5 áreas', frac(p.filter(r => r.banco_rotativo > 0).length, 5), p.filter(r => r.banco_rotativo > 0).length + ' de 5 áreas', 'Cada área genera preguntas sin repetir')
  C(ex, 'Banco original de ' + META_ORIGINAL + ' preguntas por área', frac(p.reduce((s, r) => s + Math.min(r.banco_original, META_ORIGINAL), 0), META_ORIGINAL * 5), p.reduce((s, r) => s + r.banco_original, 0) + ' preguntas originales', META_ORIGINAL + ' por área')
  C(ex, 'Preguntas curadas con explicación de cada opción', frac(p.reduce((s, r) => s + Math.min(r.banco_curado, META_CURADO), 0), META_CURADO * 5), p.reduce((s, r) => s + r.banco_curado, 0) + ' preguntas curadas', META_CURADO + ' por área')
  C(ex, 'Unicidad del banco verificada', unicidad ? 1 : 0, 'tests/v21-unicidad.cjs ' + (unicidad ? 'aprobada' : 'falla'))
  C(ex, 'Revisión docente del banco (P09)', tareaHecha('P09'), 'TAREAS.md P09')
  C(ex, 'Fase y prioridad definidas (P03)', tareaHecha('P03'), 'TAREAS.md P03')
}

C('Interfaz', 'Contraste AA en colores del juego', contraste ? 1 : 0, 'tools/contraste.cjs')
C('Interfaz', 'Pruebas E2E de pantallas', frac(Math.min(e2eTests, 30), 30), e2eTests + ' pruebas en ' + e2e.length + ' archivos', '30 pruebas')
C('Interfaz', 'Funciona sin conexión (service worker)', existe('public/sw.js') && existe('tests/e2e/offline.spec.js') ? 1 : 0, 'public/sw.js y offline.spec.js')
C('Interfaz', 'Página de inicio con ilustración y vista previa al compartir', /og:image/.test(landing) && /hero-estudiantes|ilus-h|hero-art/.test(landing) ? 1 : 0, 'public/landing.html')
C('Interfaz', 'Demo limitada controlable', existe('public/juego/demo.html') && existe('tests/e2e/demo.spec.js') ? 1 : 0, 'demo.html y demo.spec.js')
C('Interfaz', 'Accesos directos del ícono funcionando', atajosOk ? 1 : 0, (manifest.shortcuts || []).length + ' accesos; ' + (atajosOk ? 'abren el juego' : 'apuntan a la página de inicio'))
C('Interfaz', 'Número sobre el ícono (Badging API)', /setAppBadge/.test(html) ? 1 : 0, 'navigator.setAppBadge en el juego')
C('Interfaz', 'Accesibilidad revisada (semana 2)', marcada(planSemanas, 'Accesibilidad'), 'PLAN-SEMANAS-2026-12.md')
C('Interfaz', 'Liga con personas reales probada', marcada(planSemanas, 'Liga con personas reales'), 'PLAN-SEMANAS-2026-12.md')

C('Seguridad', 'Comprobaciones de seguridad del repositorio', segOk + segMal ? frac(segOk, segOk + segMal) : 0, segOk + ' de ' + (segOk + segMal) + ' aprobadas', 'tests/seguridad.cjs')
C('Seguridad', 'Dependencias sin vulnerabilidades', vulns === null ? null : vulns === 0 ? 1 : 0, vulns === null ? 'npm audit sin respuesta' : vulns + ' vulnerabilidades (npm audit)')
C('Seguridad', 'Cabeceras de seguridad en Vercel (M8)', /Content-Security-Policy/.test(leer('vercel.json')) && /Strict-Transport-Security/.test(leer('vercel.json')) ? 1 : 0, 'vercel.json: CSP y HSTS')
C('Seguridad', 'Liga sin vista SECURITY DEFINER (M9)', marcada(planAgentes, 'M9'), 'PLAN-ACCION-AGENTES.md M9')
C('Seguridad', 'Protección de contraseñas filtradas (H2)', marcada(planAgentes, 'H2'), 'Solo en plan Pro de Supabase')
C('Seguridad', 'Backup y recuperación definidos (H3)', marcada(planAgentes, 'H3'), 'PLAN-ACCION-AGENTES.md H3')

C('Pruebas', 'Pruebas unitarias', unitPass + unitFail ? frac(unitPass, unitPass + unitFail) : 0, unitPass + ' aprobadas, ' + unitFail + ' fallidas')
C('Pruebas', 'Prueba de bloques del juego', bloques ? 1 : 0, 'tests/v63-bloques.cjs')
C('Pruebas', 'Rutas publicables', rutas ? 1 : 0, 'tests/github-pages-paths.cjs')
C('Pruebas', 'Reglas de los avisos push', reglas ? 1 : 0, 'tests/push-reglas.cjs')
C('Pruebas', 'Flujo automático de calidad en GitHub', existe('.github/workflows/calidad-seguridad.yml') ? 1 : 0, 'calidad-seguridad.yml')

const tAg = [...planAgentes.matchAll(/^- \[([ x])\] \*\*([MCHT]\d+)\./gm)]
const tSem = [...planSemanas.matchAll(/^- \[([ x])\]/gm)]
C('Plan de trabajo', 'Tareas del plan de agentes', frac(tAg.filter(m => m[1] === 'x').length, tAg.length), tAg.filter(m => m[1] === 'x').length + ' de ' + tAg.length + ' hechas')
C('Plan de trabajo', 'Tareas del plan de tres semanas', frac(tSem.filter(m => m[1] === 'x').length, tSem.length), tSem.filter(m => m[1] === 'x').length + ' de ' + tSem.length + ' hechas')

/* ---------- pendientes: lo que falta, tarea por tarea ---------- */
// Lee las casillas sin marcar de los dos planes y las tareas "Pendiente" de TAREAS.md.
const PERSONAS = [['Dueña', /\bdueñ[ao]\b/i], ['Mistral', /\bMistral\b/], ['Copilot', /\bCopilot\b/], ['Claude', /\bClaude\b/], ['Docentes', /\bdocentes\b/i]]
const quien = txt => { const p = PERSONAS.map(([n, re]) => [n, (txt.match(re) || { index: -1 }).index]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]); return p.length ? p[0][0] : '' }
const limpiar = s => s.replace(/\*\*|`|\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim()
const primeraFrase = s => { const t = limpiar(s); const m = t.match(/^(.{20,}?[.;])(\s|$)/); const f = m ? m[1] : t; return f.length > 160 ? f.slice(0, 157).replace(/\s+\S*$/, '') + '…' : f.replace(/[.;]$/, '') }
const PILARES_DE = id => {
  const p = []
  if (/P03|P09|P12/.test(id)) p.push('Saber 11', 'Saber Pro', 'Saber TyT')
  if (/^(H2|H3|M9)\b/.test(id)) p.push('Seguridad')
  return p
}
function casillasPendientes(txt, plan, nivelSeccion) {
  const filas = []
  let seccion = '', subseccion = ''
  const lineas = txt.split('\n')
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i]
    if (/^## /.test(l)) { seccion = limpiar(l.replace(/^## /, '')); subseccion = ''; continue }
    if (/^### /.test(l)) { subseccion = limpiar(l.replace(/^### /, '')); continue }
    const m = l.match(/^- \[ \] (.*)$/)
    if (!m) continue
    let cuerpo = m[1]
    for (let j = i + 1; j < lineas.length && /^\s{2,}\S/.test(lineas[j]) && !/^\s*\*[A-ZÁÉÍÓÚ]/.test(lineas[j].trim()); j++) cuerpo += ' ' + lineas[j].trim()
    let id = '', tarea = '', resp = ''
    const b = cuerpo.match(/^\*\*([^*]+)\*\*\s*(.*)$/)
    if (b) {
      const neg = b[1].trim(), resto = b[2]
      const idSolo = neg.match(/^([A-Z]+\d+(?:\/[A-Z]*\d+)*)[.:]?$/)
      const persona = neg.match(/^(Claude|Mistral|Copilot|Dueña|Dueño)\s*:$/i)
      const idTitulo = neg.match(/^([A-Z]+\d+)\.\s+(.+)$/)
      if (idSolo) { id = idSolo[1]; tarea = primeraFrase(resto) }
      else if (persona) { resp = persona[1]; tarea = primeraFrase(resto) }
      else if (idTitulo) { id = idTitulo[1]; tarea = limpiar(idTitulo[2]).replace(/[.:]$/, '') }
      else tarea = limpiar(neg).replace(/[.:]$/, '') + (/^\(/.test(resto.trim()) ? ' ' + limpiar(resto.match(/^\s*(\([^)]*\))/)[1]) : '')
    } else tarea = primeraFrase(cuerpo)
    const contexto = nivelSeccion === 2 ? seccion : subseccion
    const encabezadoPersona = PERSONAS.find(([n]) => n === subseccion)
    const quienEs = resp || (encabezadoPersona && encabezadoPersona[0]) || quien(tarea) || quien(cuerpo.slice(0, 120)) || quien(subseccion) || quien(seccion)
    tarea = tarea.charAt(0).toUpperCase() + tarea.slice(1)
    filas.push({ plan, id, tarea, responsable: /^dueñ/i.test(quienEs) ? 'Dueña' : (quienEs || 'Sin asignar'), cuando: contexto, pilares: [...new Set(['Plan de trabajo', ...PILARES_DE(id + ' ' + tarea)])].join(', ') })
  }
  return filas
}
const pendientes = [
  ...casillasPendientes(planAgentes, 'Plan de agentes', 3),
  ...casillasPendientes(planSemanas, 'Plan de tres semanas', 2)
]
for (const m of tareas.matchAll(/^\| (P\d+) \| ([^|]+) \| Pendiente \| ([^|]+) \|/gm)) {
  const r = m[3].trim()
  pendientes.push({ plan: 'Tareas del proyecto', id: m[1], tarea: primeraFrase(m[2]), responsable: /usuario|dueñ/i.test(r) ? 'Dueña' : r, cuando: 'TAREAS.md', pilares: PILARES_DE(m[1]).join(', ') })
}

/* ---------- salida ---------- */
let commit = ''
try { commit = execSync('git rev-parse --short HEAD', { cwd: RAIZ }).toString().trim() } catch (e) {}
const ahora = new Date().toISOString()
const codigo = fs.readFileSync(__filename, 'utf8')
const meta = [
  { label: 'Generado', value: ahora },
  { label: 'Commit', value: commit },
  { label: 'metricas-avance.cjs', value: codigo, type: 'code', lang: 'javascript' }
]
fs.mkdirSync(SALIDA, { recursive: true })
fs.writeFileSync(path.join(SALIDA, 'criterios.json'), JSON.stringify({ rows: filas, meta }))
fs.writeFileSync(path.join(SALIDA, 'preguntas.json'), JSON.stringify({ rows: preguntas, meta }))
fs.writeFileSync(path.join(SALIDA, 'pendientes.json'), JSON.stringify({ rows: pendientes, meta }))
// historial: un registro por pilar y dia, mas el promedio general
const fecha = process.env.FECHA || new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10)
let previo = []
try { if (process.argv[3]) previo = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).rows || [] } catch (e) {}
const hoy = []
const pilares = [...new Set(filas.map(f => f.pilar))]
for (const p of pilares) {
  const v = filas.filter(f => f.pilar === p && f.logro !== null)
  if (v.length) hoy.push({ fecha, pilar: p, avance: Math.round(v.reduce((s, f) => s + f.logro, 0) / v.length * 1000) / 1000 })
}
if (hoy.length) hoy.push({ fecha, pilar: 'General', avance: Math.round(hoy.reduce((s, r) => s + r.avance, 0) / hoy.length * 1000) / 1000 })
const historial = previo.filter(r => r.fecha !== fecha).concat(hoy).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.pilar.localeCompare(b.pilar))
fs.writeFileSync(path.join(SALIDA, 'historial.json'), JSON.stringify({ rows: historial, meta }))
console.log('Metricas: ' + filas.length + ' criterios, ' + preguntas.length + ' filas de preguntas, ' + pendientes.length + ' pendientes -> ' + SALIDA)
