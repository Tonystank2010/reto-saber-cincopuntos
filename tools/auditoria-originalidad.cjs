#!/usr/bin/env node
/*
 * Auditoría de originalidad frente a material oficial del Icfes.
 *
 * Uso: node tools/auditoria-originalidad.cjs <carpeta-con-txt-del-icfes> [n=8]
 *   La carpeta contiene el texto extraído (pdftotext) de los cuadernillos, guías,
 *   marcos e infografías del Icfes. Ese material NO se guarda en el repositorio.
 *
 * Busca secuencias de n palabras seguidas (por defecto 8) que aparezcan a la vez en
 * el contenido del proyecto y en el material oficial:
 *   1. el banco original (contenido/banco-original/*.json),
 *   2. las 10.003 preguntas que generan las fábricas del módulo v21 del juego
 *      y las preguntas del banco de lecciones public/juego/banco-rs68.js,
 *   3. todo el texto de public/juego/Reto-Saber.html, excepto el módulo v56.
 * Escribe un informe en JSON en la ruta indicada por --salida (opcional).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const dirOficial = process.argv[2];
const N = Number((process.argv.find(a => /^n=\d+$/.test(a)) || 'n=8').slice(2));
const salida = (process.argv.find(a => a.startsWith('--salida=')) || '').slice(9);
if (!dirOficial || !fs.existsSync(dirOficial)) { console.error('Indique la carpeta con el texto del Icfes.'); process.exit(2); }

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9ñ]+/g, ' ').trim().split(' ').filter(Boolean);

// Frases genéricas de instrucciones que no indican copia de contenido
const GENERICAS = [
  'responda las preguntas de acuerdo con la siguiente informacion',
  'de acuerdo con la informacion anterior',
  'de acuerdo con el texto anterior',
  'lea el siguiente texto y responda',
  'responda las preguntas de acuerdo con el siguiente texto',
  'de acuerdo con la siguiente informacion'
].map(f => norm(f).join(' '));

// 1) shingles del material oficial
const oficiales = new Map(); // shingle -> archivo
const archivos = fs.readdirSync(dirOficial).filter(f => f.endsWith('.txt'));
for (const f of archivos) {
  const w = norm(fs.readFileSync(path.join(dirOficial, f), 'utf8'));
  for (let i = 0; i + N <= w.length; i++) {
    const s = w.slice(i, i + N).join(' ');
    if (!oficiales.has(s)) oficiales.set(s, f);
  }
}

function coincidencias(texto) {
  const w = norm(texto);
  const hits = [];
  for (let i = 0; i + N <= w.length; i++) {
    const s = w.slice(i, i + N).join(' ');
    if (oficiales.has(s) && !GENERICAS.some(g => g.includes(s) || s.includes(g))) hits.push({ i, s, f: oficiales.get(s) });
  }
  // agrupar en tramos consecutivos
  const tramos = [];
  for (const h of hits) {
    const t = tramos[tramos.length - 1];
    if (t && h.i <= t.fin + 1) { t.fin = h.i; } else tramos.push({ ini: h.i, fin: h.i, f: h.f });
  }
  return { total: Math.max(0, w.length - N + 1), hits: hits.length,
    tramos: tramos.map(t => ({ palabras: t.fin - t.ini + N, texto: w.slice(t.ini, t.fin + N).join(' '), fuente: t.f })) };
}

const informe = { n: N, archivos_oficiales: archivos.length, banco_original: [], fabricas_v21: [], juego: [] };

// 2) banco original
const BO = path.join(RAIZ, 'contenido', 'banco-original');
for (const sub of ['saber11', 'saber-tyt', 'saber-pro']) {
  const d = path.join(BO, sub);
  if (!fs.existsSync(d)) continue;
  for (const f of fs.readdirSync(d).filter(x => x.endsWith('.json'))) {
    const j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
    j.bloques.forEach((b, bi) => {
      const c = coincidencias(b.contexto);
      if (c.tramos.length) informe.banco_original.push({ archivo: `${sub}/${f}`, bloque: bi, parte: 'contexto', tramos: c.tramos });
      b.preguntas.forEach((q, qi) => {
        const c2 = coincidencias([q.e, ...q.o, q.x].join(' . '));
        if (c2.tramos.length) informe.banco_original.push({ archivo: `${sub}/${f}`, bloque: bi, pregunta: qi, enunciado: q.e, tramos: c2.tramos });
      });
    });
  }
}

// 3) fábricas v21 (10.003 preguntas generadas)
const html = fs.readFileSync(path.join(RAIZ, 'public', 'juego', 'Reto-Saber.html'), 'utf8');
try {
  global.NIV = ['Básico', 'Intermedio', 'Avanzado'];
  global.shuf = a => a.slice();
  global.BANK = []; global.U = () => ({}); global.save = () => {}; global.window = global;
  const mod = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('v21: banco rotativo'));
  eval(mod);
  const RS = global.RS10K;
  let generadas = 0;
  for (const a of Object.keys(RS.cuota)) for (let i = 0; i < RS.cuota[a]; i++) {
    const q = RS.fabrica[a](i); generadas++;
    const c = coincidencias([q.contexto || '', q.enunciado, ...(q.opciones || []).map(o => o.texto), q.explicacion].join(' . '));
    if (c.tramos.length) informe.fabricas_v21.push({ area: a, i, id: q.id, enunciado: q.enunciado, tramos: c.tramos });
  }
  informe.fabricas_generadas = generadas;
} catch (e) { informe.error_fabricas = String(e && e.message || e); }

// 3b) banco de lecciones de Saber 11 (public/juego/banco-rs68.js)
informe.banco_rs68 = [];
try {
  const src = fs.readFileSync(path.join(RAIZ, 'public', 'juego', 'banco-rs68.js'), 'utf8');
  const BANK = new Function('window', src + '\n;return BANK;')({});
  informe.banco_rs68_preguntas = BANK.length;
  for (const q of BANK) {
    const c = coincidencias([q.contexto || q.texto || '', q.enunciado, ...(q.opciones || []).map(o => typeof o === 'string' ? o : o.texto), q.explicacion].join(' . '));
    if (c.tramos.length) informe.banco_rs68.push({ id: q.id, area: q.area, enunciado: q.enunciado, tramos: c.tramos });
  }
} catch (e) { informe.error_rs68 = String(e && e.message || e); }

// 4) todo el texto del juego, sin el módulo v56 (material oficial ya identificado)
const ini = html.indexOf('/* ---- v56: material oficial del Icfes');
const fin = ini >= 0 ? html.indexOf('</script>', ini) : -1;
const sinV56 = ini >= 0 ? html.slice(0, ini) + html.slice(fin) : html;
const cj = coincidencias(sinV56.replace(/<[^>]+>/g, ' '));
informe.juego = cj.tramos;
if (ini >= 0) { const v = coincidencias(html.slice(ini, fin)); informe.v56 = { tramos: v.tramos.length, palabras_coincidentes: v.hits }; }

const resumen = {
  material_oficial_archivos: archivos.length,
  ventana_palabras: N,
  banco_original_coincidencias: informe.banco_original.length,
  fabricas_generadas: informe.fabricas_generadas,
  fabricas_con_coincidencias: informe.fabricas_v21.length,
  banco_rs68_preguntas: informe.banco_rs68_preguntas,
  banco_rs68_con_coincidencias: informe.banco_rs68.length,
  error_rs68: informe.error_rs68,
  juego_tramos_fuera_de_v56: informe.juego.length,
  v56_tramos: informe.v56 && informe.v56.tramos
};
console.log(JSON.stringify(resumen, null, 1));
if (salida) fs.writeFileSync(salida, JSON.stringify(informe, null, 1));
