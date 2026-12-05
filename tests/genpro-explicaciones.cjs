#!/usr/bin/env node
// =====================================================================
// tests/genpro-explicaciones.cjs — M1 (plan del 5 de diciembre)
//
// Cuenta las explicaciones (why) repetidas en GENPRO (banco de practica
// Saber Pro / TyT en public/juego/banco-rs68.js) para acompanar la
// reescritura de explicaciones genericas por area:
//   - por area: opciones totales, whys vacios (opcion correcta), whys
//     distintos y whys que comparten texto con otra opcion;
//   - dentro de cada pregunta: cuantas preguntas tienen dos opciones
//     con el mismo why (la señal a vigilar para declarar un area hecha);
//   - top de textos genericos mas repetidos.
//
// Uso:
//   node tests/genpro-explicaciones.cjs              -> informe (exit 0)
//   node tests/genpro-explicaciones.cjs --strict "Lectura Crítica"
//       -> exit 1 si esa area todavia tiene dos whys iguales dentro de
//          alguna pregunta (para exigir el criterio por area)
// =====================================================================
'use strict';
const fs = require('fs');

const F = 'public/juego/banco-rs68.js';
const src = fs.readFileSync(F, 'utf8');
const gi = src.indexOf('const GENPRO=');
const gj = src.indexOf('];', gi);
if (gi < 0 || gj < 0) {
  console.error('No se encontro el arreglo GENPRO en ' + F);
  process.exit(2);
}
const GENPRO = JSON.parse(src.slice(gi + 13, gj + 1));

// --strict <area> (se puede repetir)
const areas = [];
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--strict') {
    const a = process.argv[i + 1];
    if (!a) { console.error('--strict requiere el nombre del area'); process.exit(2); }
    areas.push(a); i++;
  }
}

const porArea = {};
for (const q of GENPRO) {
  const a = (porArea[q.area] = porArea[q.area] || {
    preguntas: 0, opciones: 0, vacios: 0, textos: new Map(), preguntasConDup: 0,
  });
  a.preguntas++;
  const vistos = new Set();
  let dup = false;
  for (const o of q.opciones) {
    a.opciones++;
    const w = (o.why || '').trim();
    if (!w) { a.vacios++; continue; }
    a.textos.set(w, (a.textos.get(w) || 0) + 1);
    if (vistos.has(w)) dup = true;
    vistos.add(w);
  }
  if (dup) a.preguntasConDup++;
}

let totalRepetidos = 0;
console.log('Explicaciones repetidas en GENPRO (' + GENPRO.length + ' preguntas)\n');
for (const [area, a] of Object.entries(porArea)) {
  const repetidos = [...a.textos.entries()].filter(([, n]) => n > 1);
  const usos = repetidos.reduce((s, [, n]) => s + n, 0);
  totalRepetidos += usos;
  console.log(
    area + ': ' + a.preguntas + ' preguntas, ' + a.opciones + ' opciones, ' +
    a.vacios + ' correctas (sin why), ' + a.textos.size + ' whys distintos, ' +
    'whys compartidos: ' + usos + ' (' + repetidos.length + ' textos), ' +
    'preguntas con why repetido: ' + a.preguntasConDup
  );
  const top = repetidos.sort((x, y) => y[1] - x[1]).slice(0, 3);
  for (const [w, n] of top) console.log('    x' + n + ' ' + w.slice(0, 78));
}
console.log('\nTotal de opciones cuyo why comparte texto con otra opcion: ' + totalRepetidos);

let fallo = false;
for (const area of areas) {
  const a = porArea[area];
  if (!a) { console.error('Area desconocida para --strict: ' + area); process.exit(2); }
  if (a.preguntasConDup > 0) {
    console.error('STRICT FALLA: ' + area + ' tiene ' + a.preguntasConDup + ' pregunta(s) con dos whys iguales');
    fallo = true;
  } else {
    console.log('STRICT OK: ' + area + ' sin whys repetidos dentro de sus preguntas');
  }
}
process.exit(fallo ? 1 : 0);
