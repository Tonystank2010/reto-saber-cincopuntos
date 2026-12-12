#!/usr/bin/env node
/* Valida un lote de preguntas redactado por una IA (JSON de 5) antes de pasarlo al banco.
   Uso: node tools/validar-lote.cjs ruta/lote.json
   Revisa: formato, k vs o, reparto de claves A-D, nombres/marca, duplicados contra los bancos
   (hash exacto y similitud de palabras). NO verifica que la respuesta sea correcta: eso lo hace Claude y un docente. */
const fs = require('fs'), crypto = require('crypto'), path = require('path')
const raiz = path.join(__dirname, '..', 'public', 'juego')
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const hash = s => crypto.createHash('sha1').update(norm(s)).digest('hex').slice(0, 8)
const pal = s => new Set(norm(s).split(' ').filter(w => w.length > 3))
const jac = (a, b) => { let i = 0; a.forEach(w => { if (b.has(w)) i++ }); return a.size + b.size - i ? i / (a.size + b.size - i) : 0 }

function cargarBancos(excepto) {
  global.window = global
  const out = []
  try { (0, eval)(fs.readFileSync(path.join(raiz, 'banco-rs68.js'), 'utf8') + ';global.__B=BANK')
    ;(function w(o, d) { if (Array.isArray(o)) o.forEach(x => { if (x && x.enunciado) out.push({ c: x.competencia, e: x.enunciado }); else w(x, d + 1) }); else if (o && typeof o === 'object' && d < 5) Object.values(o).forEach(x => w(x, d + 1)) })(global.__B, 0) } catch (e) {}
  // Las preguntas de contenido/lotes tienen id S11-XX-Fnnn. Ya estan en el banco, pero un lote
  // que se vuelve a validar no debe chocar contra su propia copia importada.
  try { (0, eval)(fs.readFileSync(path.join(raiz, 'banco-original.js'), 'utf8'))
    ;(global.RS97BANCO || []).forEach(x => { if (!/-F\d{3}$/.test(String(x.id))) out.push({ c: x.c, e: x.e }) }) } catch (e) {}
  // Los lotes que aun no se importan tambien cuentan: se comparan entre si, menos el archivo que se valida.
  try {
    const dir = path.join(__dirname, '..', 'contenido', 'lotes')
    fs.readdirSync(dir).filter(x => x.endsWith('.json')).forEach(x => {
      const p = path.join(dir, x)
      if (excepto && path.resolve(p) === path.resolve(excepto)) return
      JSON.parse(fs.readFileSync(p, 'utf8')).forEach(q => { if (q && q.e) out.push({ c: q.c, e: q.e }) })
    })
  } catch (e) {}
  return out
}

const f = process.argv[2]
if (!f) { console.error('Uso: node tools/validar-lote.cjs lote.json'); process.exit(2) }
let lote
try { lote = JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { console.error('JSON no valido: ' + e.message); process.exit(1) }
const errs = [], avisos = []
if (!Array.isArray(lote)) { console.error('Debe ser un arreglo'); process.exit(1) }
if (lote.length !== 5) avisos.push('El lote trae ' + lote.length + ' preguntas (se esperaban 5)')
const banco = cargarBancos(f), hs = new Set(banco.map(b => hash(b.e))), pb = banco.map(b => ({ p: pal(b.e), e: b.e }))
const claves = new Set(), hl = new Set()
lote.forEach((q, i) => {
  const t = 'Pregunta ' + (i + 1) + ': '
  for (const k of ['a', 'c', 'e', 'o', 'k', 'x']) if (q[k] === undefined || q[k] === '') errs.push(t + 'falta ' + k)
  if (!Array.isArray(q.o) || q.o.length !== 4) errs.push(t + 'o debe tener 4 opciones')
  else if (new Set(q.o.map(norm)).size < 4) errs.push(t + 'hay opciones repetidas')
  if (!/^[ABCD]$/.test(q.k || '')) errs.push(t + 'k invalida')
  else claves.add(q.k)
  const txt = [q.e, q.ctx, ...(q.o || []), q.x].join(' ')
  if (/icfes/i.test(txt)) errs.push(t + 'menciona la marca Icfes')
  if (/\b(don|doña|profesor|profesora|sr\.|sra\.)\s+[A-ZÁÉÍÓÚ][a-záéíóú]+/.test(txt)) avisos.push(t + 'parece nombre de persona (revisar)')
  const h = hash(q.e || ''); if (hl.has(h)) errs.push(t + 'repetida dentro del lote'); hl.add(h)
  if (hs.has(h)) errs.push(t + 'duplicada exacta en el banco')
  else { const p = pal(q.e || ''); const m = pb.reduce((a, b) => { const s = jac(p, b.p); return s > a.s ? { s, e: b.e } : a }, { s: 0 }); if (m.s > 0.7) avisos.push(t + 'muy parecida a: «' + m.e.slice(0, 70) + '…» (' + Math.round(m.s * 100) + '%)') }
  if (Array.isArray(q.o) && q.o.length === 4 && /^[ABCD]$/.test(q.k || '')) { const L = q.o.map(x => String(x).length), c = L['ABCD'.indexOf(q.k)]; if (c === Math.max(...L) && c > Math.min(...L) * 1.6) avisos.push(t + 'la correcta es la mas larga por mucho (sesgo de longitud)') }
})
if (lote.length >= 4) for (const k of 'ABCD') if (!claves.has(k)) errs.push('Reparto de claves: no hay ninguna ' + k)
const cuenta = {}; lote.forEach(q => cuenta[q.k] = (cuenta[q.k] || 0) + 1)
console.log('Claves del lote:', JSON.stringify(cuenta))
avisos.forEach(a => console.log('AVISO ' + a)); errs.forEach(e => console.log('ERROR ' + e))
console.log(errs.length ? '\nRechazado: ' + errs.length + ' error(es).' : '\nFormato y duplicados OK. Falta que Claude verifique las respuestas y que un docente revise.')
process.exit(errs.length ? 1 : 0)
