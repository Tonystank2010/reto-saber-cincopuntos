#!/usr/bin/env node
/* Valida todos los lotes de contenido/lotes/ con tools/validar-lote.cjs.
   Falla si un lote da error o aviso, para que npm test lo detecte antes de fusionar.
   Uso: node tools/validar-lotes.cjs */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const DIR = path.join(__dirname, '..', 'contenido', 'lotes')
const VALIDADOR = path.join(__dirname, 'validar-lote.cjs')
const archivos = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith('.json')).sort() : []

if (!archivos.length) {
  console.log('lotes: no hay archivos en contenido/lotes/')
  process.exit(0)
}

const malos = []
for (const f of archivos) {
  const r = spawnSync(process.execPath, [VALIDADOR, path.join(DIR, f)], { encoding: 'utf8' })
  const salida = (r.stdout || '') + (r.stderr || '')
  const avisos = salida.split('\n').filter(l => l.startsWith('AVISO')).length
  if (r.status !== 0 || avisos) {
    malos.push({ f, salida: salida.trim() })
  }
}

for (const m of malos) {
  console.error('== ' + m.f)
  console.error(m.salida.split('\n').map(l => '  ' + l).join('\n'))
}

if (malos.length) {
  console.error(`\nlotes FALLA: ${malos.length} de ${archivos.length} con errores o avisos.`)
  process.exit(1)
}
console.log(`lotes OK (${archivos.length} lotes)`)
