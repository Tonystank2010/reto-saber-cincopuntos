#!/usr/bin/env node
/* Revision automatica de un PR de contenido (lotes de preguntas de Freebuff, Grok u otros).
   Uso: node tools/revisar-pr.cjs <numero-de-PR>
   Requiere `gh`. Imprime PASA o REVISAR y la lista de motivos. No fusiona nada.
   Reglas (docs/planeacion/FLUJO-REVISION-PR.md): solo archivos en contenido/lotes/ (y docs/planeacion/COBERTURA-TEMAS-SABER11.md),
   JSON valido, estructura, sin correos/claves, validar-lote en archivos nuevos, sin PR en conflicto.
   NO verifica que cada respuesta sea correcta: eso lo hace Claude leyendo las preguntas nuevas. */
const { execFileSync, spawnSync } = require('child_process')
const fs = require('fs'), os = require('os'), path = require('path')
const n = process.argv[2]
if (!/^\d+$/.test(n || '')) { console.error('Uso: node tools/revisar-pr.cjs <numero>'); process.exit(2) }
const REPO = process.env.REPO || 'Tonystank2010/reto-saber-cincopuntos'
const gh = a => execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 })
const pr = JSON.parse(gh([`repos/${REPO}/pulls/${n}`]))
const files = JSON.parse(gh(['--paginate', `repos/${REPO}/pulls/${n}/files?per_page=100`]))
const motivos = [], notas = []
const PERMITIDO = /^(contenido\/lotes\/[\w.-]+\.json|docs\/planeacion\/COBERTURA-TEMAS-SABER11\.md)$/
const SECRETO = /[\w.+-]+@[\w-]+\.[\w.-]+|sk-[A-Za-z0-9]{16,}|eyJ[A-Za-z0-9_-]{20,}|service_role|BEGIN [A-Z ]*PRIVATE KEY/
if (pr.state !== 'open') motivos.push('El PR no esta abierto')
if (pr.mergeable === false || pr.mergeable_state === 'dirty') motivos.push('Tiene conflictos (no se empuja a ramas ajenas: se rehace en un PR propio)')
if (files.length === 0) motivos.push('Sin archivos')
if (files.length > 60) motivos.push('Demasiados archivos (' + files.length + ')')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'revpr-'))
for (const f of files) {
  if (!PERMITIDO.test(f.filename)) { motivos.push('Archivo fuera de lo permitido: ' + f.filename); continue }
  if (f.status === 'removed') { motivos.push('Borra un archivo: ' + f.filename); continue }
  const raw = execFileSync('gh', ['api', `repos/${REPO}/contents/${f.filename}?ref=${pr.head.sha}`, '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', maxBuffer: 1 << 26 })
  if (SECRETO.test(raw)) motivos.push('Posible correo o clave en ' + f.filename)
  if (!f.filename.endsWith('.json')) continue
  let lote
  try { lote = JSON.parse(raw) } catch (e) { motivos.push('JSON no valido en ' + f.filename); continue }
  if (!Array.isArray(lote)) { motivos.push('No es un arreglo: ' + f.filename); continue }
  lote.forEach((q, i) => {
    const id = f.filename.split('/').pop() + ' P' + (i + 1)
    if (!q.e || !Array.isArray(q.o) || q.o.length !== 4) motivos.push(id + ': formato (e, o de 4 opciones)')
    else if (!'ABCD'.includes(q.k || '#')) motivos.push(id + ': clave k invalida')
    else {
      if (new Set(q.o.map(x => String(x).toLowerCase().trim())).size !== 4) motivos.push(id + ': opciones repetidas')
      const L = q.o.map(x => String(x).length), c = L['ABCD'.indexOf(q.k)]
      if (c === Math.max(...L) && L.filter(x => x === c).length === 1) notas.push(id + ': la correcta es la unica mas larga')
    }
    if (!q.x) motivos.push(id + ': sin explicacion (x)')
  })
  if (f.status === 'added') {
    const r = spawnSync('node', [path.join(__dirname, 'validar-lote.cjs'), (fs.writeFileSync(path.join(tmp, path.basename(f.filename)), raw), path.join(tmp, path.basename(f.filename)))], { encoding: 'utf8' })
    if (r.status !== 0) motivos.push('validar-lote rechaza ' + f.filename + ': ' + (r.stdout + r.stderr).split('\n').filter(l => /ERROR|Rechazado/.test(l)).slice(0, 3).join(' | '))
  } else notas.push(f.filename + ' ya existia: solo se revisa formato; Claude debe leer las preguntas cambiadas')
}
console.log(`PR ${n}: ${pr.title}`)
notas.forEach(x => console.log('  nota: ' + x))
if (motivos.length) { console.log('REVISAR'); motivos.forEach(x => console.log('  - ' + x)); process.exit(1) }
console.log('PASA (falta que Claude lea las respuestas nuevas)')
