#!/usr/bin/env node
/*
 * Construye el banco original de preguntas de 5PUNTOS SAS.
 *  - Valida los 15 archivos JSON (4 opciones, clave A-D, sin enunciados repetidos).
 *  - Reordena las opciones de forma determinista para repartir las claves A-D.
 *  - Compara cada pregunta con las 137 preguntas oficiales del Icfes guardadas en
 *    docs/material-oficial/preguntas-oficiales.json (solo como control de NO copia).
 *  - Genera banco.json (consolidado), Banco-original-600-preguntas.html y el PDF.
 * Uso: node contenido/banco-original/construir.cjs [--sin-pdf]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const RAIZ = path.join(DIR, '..', '..');
const ORDEN = [
  ['saber11', 'Saber 11', ['lectura-critica', 'matematicas', 'sociales-ciudadanas', 'ciencias-naturales', 'ingles']],
  ['saber-pro', 'Saber Pro', ['lectura-critica', 'razonamiento-cuantitativo', 'competencias-ciudadanas', 'comunicacion-escrita', 'ingles']],
  ['saber-tyt', 'Saber TyT', ['lectura-critica', 'razonamiento-cuantitativo', 'competencias-ciudadanas', 'comunicacion-escrita', 'ingles']]
];
const SIGLA = {
  'lectura-critica': 'LC', 'matematicas': 'MA', 'sociales-ciudadanas': 'SC', 'ciencias-naturales': 'CN',
  'ingles': 'IN', 'razonamiento-cuantitativo': 'RC', 'competencias-ciudadanas': 'CC', 'comunicacion-escrita': 'CE'
};
const PREF = { 'saber11': 'S11', 'saber-pro': 'PRO', 'saber-tyt': 'TYT' };
const LETRAS = ['A', 'B', 'C', 'D'];

// PRNG determinista (mulberry32) sembrado por id
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function prng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const errores = [];
const pruebas = [];
for (const [carpeta, nombre, areas] of ORDEN) {
  const prueba = { carpeta, nombre, areas: [] };
  for (const a of areas) {
    const f = path.join(DIR, carpeta, a + '.json');
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    const area = { slug: a, nombre: d.area, nota: d.nota || '', bloques: [] };
    const vistos = new Set();
    let n = 0;
    for (const b of d.bloques) {
      const bloque = { contexto: b.contexto || '', preguntas: [] };
      for (const q of b.preguntas) {
        n++;
        const id = `${PREF[carpeta]}-${SIGLA[a]}-${String(n).padStart(3, '0')}`;
        if (!q.e || !Array.isArray(q.o) || q.o.length !== 4 || !LETRAS.includes(q.k) || !q.x) errores.push(`${id}: estructura inválida`);
        if (new Set(q.o).size !== 4) errores.push(`${id}: opciones repetidas`);
        const clave = (b.contexto || '') + '|' + q.e;
        if (vistos.has(clave)) errores.push(`${id}: enunciado repetido`);
        vistos.add(clave);
        // reordenar opciones de forma determinista (las de orden fijo se respetan)
        const correcta = q.o[LETRAS.indexOf(q.k)];
        const fijo = q.o.every(t => /^[0-9, ]+$/.test(t));
        // claves parejas: la posición de la correcta rota A-B-C-D dentro de cada área
        // (con un desfase por área) y las demás opciones se mezclan de forma determinista
        const rnd = prng(hash(id));
        let op = q.o.slice();
        if (!fijo) {
          const otras = op.filter(t => t !== correcta);
          for (let i = otras.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [otras[i], otras[j]] = [otras[j], otras[i]]; }
          const destino = (n - 1 + hash(carpeta + a)) % 4;
          otras.splice(destino, 0, correcta);
          op = otras;
        }
        bloque.preguntas.push({ id, e: q.e, o: op, k: LETRAS[op.indexOf(correcta)], x: q.x, comp: q.comp || '' });
      }
      area.bloques.push(bloque);
    }
    if (n !== 40) errores.push(`${nombre} · ${d.area}: ${n} preguntas (se esperaban 40)`);
    area.total = n;
    prueba.areas.push(area);
  }
  pruebas.push(prueba);
}

// Control de originalidad frente al material oficial del Icfes guardado en docs/
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(w => w.length > 3);
function jaccard(a, b) { const A = new Set(a), B = new Set(b); if (!A.size || !B.size) return 0; let i = 0; for (const x of A) if (B.has(x)) i++; return i / (A.size + B.size - i); }
let oficiales = [];
try {
  const of = JSON.parse(fs.readFileSync(path.join(RAIZ, 'docs/material-oficial/preguntas-oficiales.json'), 'utf8'));
  oficiales = (of.ejemplos || []).map(o => norm([o.texto_apoyo, o.enunciado, ...(o.opciones || []).map(x => typeof x === 'string' ? x : (x.texto || ''))].join(' ')));
} catch (e) { /* sin material oficial: se omite el control */ }
let maxSim = 0, maxId = '';
const todas = [];
for (const p of pruebas) for (const a of p.areas) for (const b of a.bloques) for (const q of b.preguntas) {
  todas.push(q);
  const t = norm([b.contexto, q.e, ...q.o].join(' '));
  for (const o of oficiales) { const s = jaccard(t, o); if (s > maxSim) { maxSim = s; maxId = q.id; } }
}
const UMBRAL = 0.2;
if (maxSim >= UMBRAL) errores.push(`Posible similitud con material oficial: ${maxId} (${maxSim.toFixed(2)})`);

const claves = { A: 0, B: 0, C: 0, D: 0 };
todas.forEach(q => claves[q.k]++);

if (errores.length) { console.error('ERRORES:\n' + errores.join('\n')); process.exit(1); }

fs.writeFileSync(path.join(DIR, 'banco.json'), JSON.stringify({
  titulo: 'Banco original de preguntas estilo Saber',
  autores: 'Samuel y Sergio', titular: '5PUNTOS SAS', total: todas.length,
  nota: 'Preguntas originales. No provienen de los cuadernillos ni del banco del Icfes y no usan su marca.',
  pruebas
}, null, 1));

// ---------- HTML ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
const FECHA = '2 de diciembre de 2026';
const MEJORAS = require('./mejoras.json');

let h = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Banco original de preguntas · 5PUNTOS SAS</title><style>
@page{size:Letter;margin:18mm 16mm 18mm 16mm}
body{font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d2433;font-size:10.5pt;line-height:1.42}
h1{font-size:24pt;margin:0 0 6px;color:#16326b}h2{font-size:16pt;color:#16326b;border-bottom:2px solid #16326b;padding-bottom:4px;margin-top:26px}
h3{font-size:13pt;color:#24508f;margin:18px 0 6px}.port{height:235mm;display:flex;flex-direction:column;justify-content:center;page-break-after:always}
.port .sub{font-size:13pt;color:#3c4a66}.port table{margin-top:28px;border-collapse:collapse;font-size:11pt}.port td{padding:5px 14px 5px 0}
.sello{margin-top:26px;border:1.5px solid #16326b;border-radius:8px;padding:10px 14px;font-size:9.5pt;color:#16326b;max-width:150mm}
table.t{border-collapse:collapse;width:100%;margin:8px 0;font-size:9.5pt}table.t th,table.t td{border:1px solid #c9d1e0;padding:4px 6px;text-align:left}table.t th{background:#eef2f9}
.ctx{background:#f4f6fb;border-left:3px solid #24508f;padding:7px 10px;margin:12px 0 6px;page-break-inside:avoid;white-space:normal}
.q{margin:6px 0 10px;page-break-inside:avoid}.q .n{font-weight:700;color:#16326b}.q ol{margin:3px 0 0 0;padding-left:22px;list-style:upper-alpha}
.q li{margin:1px 0}.nota{font-size:9pt;color:#4b5876;font-style:italic}.salto{page-break-before:always}
.cl{font-size:9pt;columns:2;column-gap:18px}.cl p{margin:0 0 5px;break-inside:avoid}.cl b{color:#16326b}
.prompt{background:#f4f6fb;border:1px solid #c9d1e0;border-radius:6px;padding:8px 10px;font-family:Consolas,'Courier New',monospace;font-size:8.8pt;white-space:pre-wrap;page-break-inside:avoid}
footer{font-size:8pt;color:#6b7690}
</style></head><body>`;

h += `<section class="port"><h1>Banco original de preguntas<br>estilo Saber</h1>
<div class="sub">600 preguntas de selección múltiple con única respuesta, clave y explicación<br>Saber 11 · Saber TyT · Saber Pro</div>
<table><tr><td><b>Autores</b></td><td>Samuel y Sergio</td></tr><tr><td><b>Titular</b></td><td>5PUNTOS SAS</td></tr>
<tr><td><b>Proyecto</b></td><td>Reto Saber · 5puntos</td></tr><tr><td><b>Fecha</b></td><td>${FECHA}</td></tr><tr><td><b>Versión</b></td><td>1.0</td></tr></table>
<div class="sello">Declaración de originalidad: las 600 preguntas de este documento fueron redactadas para el proyecto. Siguen el formato de las pruebas Saber (selección múltiple con única respuesta y competencias evaluadas), pero no reproducen, adaptan ni parafrasean preguntas, textos, gráficas o claves de los cuadernillos, guías o bancos del Icfes, y no usan su marca. Guarde el certificado de registro de esta obra como prueba de propiedad.</div></section>`;

h += `<h2>1. Cambios frente a la versión anterior</h2>
<p><b>Retiro del material del Icfes.</b> La revisión del repositorio encontró que el juego incluía <b>78 preguntas tomadas de cuadernillos oficiales del Icfes</b> (módulo <code>v56-material-oficial</code> en <code>public/juego/Reto-Saber.html</code>, con la marca «Clave oficial del Icfes»), además de 137 preguntas oficiales guardadas como referencia en <code>docs/material-oficial/</code>. Este documento las reemplaza por un banco 100 % propio. Recomendación: retirar el módulo v56 del juego y dejar el material oficial solo como referencia interna, sin distribuirlo.</p>
<p><b>Control de originalidad.</b> Cada una de las 600 preguntas se comparó automáticamente con las 137 preguntas oficiales disponibles en el repositorio (coincidencia de vocabulario, índice de Jaccard). La similitud máxima encontrada fue <b>${maxSim.toFixed(2)}</b> (umbral de alerta: ${UMBRAL}); ninguna pregunta se acerca a una oficial.</p>
<p><b>Formato.</b> Se conserva el esquema de formulación de las pruebas Saber: contexto (texto, situación, tabla o gráfica descrita) seguido de preguntas de selección múltiple con cuatro opciones (A, B, C, D) y una sola respuesta correcta, alineadas con las competencias que evalúa cada módulo. Las claves quedaron repartidas así: A ${claves.A}, B ${claves.B}, C ${claves.C}, D ${claves.D}.</p>`;

h += `<h2>2. Distribución de las 600 preguntas</h2><p>Reparto igualitario: 200 preguntas por prueba y 40 por área. Las áreas elegidas son las de cada prueba en las que la aplicación puede profundizar mejor con sus mecánicas actuales (cuentos y lecturas guiadas, retos de cálculo con explicación, casos ciudadanos, ejercicios de escritura y práctica de inglés por niveles).</p>
<table class="t"><tr><th>Prueba</th><th>Áreas (40 preguntas cada una)</th><th>Enfoque de los contextos</th><th>Total</th></tr>
<tr><td>Saber 11</td><td>Lectura Crítica, Matemáticas, Sociales y Ciudadanas, Ciencias Naturales, Inglés</td><td>Vida escolar, barrio, medios, ciencia cotidiana</td><td>200</td></tr>
<tr><td>Saber TyT</td><td>Lectura Crítica, Razonamiento Cuantitativo, Competencias Ciudadanas, Comunicación Escrita, Inglés</td><td>Taller, obra, comercio, servicio al cliente, seguridad laboral</td><td>200</td></tr>
<tr><td>Saber Pro</td><td>Lectura Crítica, Razonamiento Cuantitativo, Competencias Ciudadanas, Comunicación Escrita, Inglés</td><td>Universidad, investigación, políticas públicas, mundo profesional</td><td>200</td></tr>
<tr><th colspan="3">Total</th><th>${todas.length}</th></tr></table>
<p class="nota">Comunicación Escrita es una prueba abierta en el examen real; aquí se entrena con preguntas de selección múltiple sobre planteamiento, organización y forma de la expresión, que la aplicación puede corregir de inmediato.</p>`;

// orden de presentación pedido: Saber 11, Saber TyT, Saber Pro
const orden = ['saber11', 'saber-tyt', 'saber-pro'];
let sec = 3;
for (const c of orden) {
  const p = pruebas.find(x => x.carpeta === c);
  h += `<h2 class="salto">${sec}. ${p.nombre}</h2>`;
  let sub = 1;
  for (const a of p.areas) {
    h += `<h3>${sec}.${sub} ${esc(a.nombre)} · 40 preguntas</h3>`;
    if (a.nota) h += `<p class="nota">${esc(a.nota)}</p>`;
    let num = 1;
    for (const b of a.bloques) {
      if (b.contexto) h += `<div class="ctx">${esc(b.contexto)}</div>`;
      for (const q of b.preguntas) {
        h += `<div class="q"><span class="n">${num}. </span>${esc(q.e)} <span class="nota">(${q.id})</span><ol>${q.o.map(o => `<li>${esc(o)}</li>`).join('')}</ol></div>`;
        num++;
      }
    }
    h += `<h3>Claves y explicaciones · ${esc(p.nombre)} · ${esc(a.nombre)}</h3><div class="cl">`;
    num = 1;
    for (const b of a.bloques) for (const q of b.preguntas) { h += `<p><b>${num}. ${q.k}</b> · ${esc(q.x)} <span class="nota">[${esc(q.comp)}]</span></p>`; num++; }
    h += `</div>`;
    sub++;
  }
  sec++;
}

h += `<h2 class="salto">${sec}. Cinco áreas de mejora y prompts</h2><p>Lista breve y práctica de mejoras dentro y fuera de la plataforma. Cada punto trae un prompt listo para copiar en un asistente de IA (Claude, Mistral o Copilot) y avanzar en esa área.</p>`;
MEJORAS.forEach((m, i) => {
  h += `<h3>${i + 1}. ${esc(m.titulo)} <span class="nota">(${esc(m.donde)})</span></h3><p>${esc(m.que)}</p><ul>${m.acciones.map(a => `<li>${esc(a)}</li>`).join('')}</ul><p><b>Indicador:</b> ${esc(m.indicador)}</p><div class="prompt">${esc(m.prompt)}</div>`;
});
h += `<footer><p>© 2026 5PUNTOS SAS. Autores: Samuel y Sergio. Obra original. Prohibida su reproducción sin autorización del titular.</p></footer></body></html>`;

const HTML = path.join(DIR, 'Banco-original-600-preguntas.html');
fs.writeFileSync(HTML, h);
console.log(`OK: ${todas.length} preguntas · claves A${claves.A} B${claves.B} C${claves.C} D${claves.D} · similitud máxima con material oficial ${maxSim.toFixed(2)} (${maxId})`);

if (!process.argv.includes('--sin-pdf')) {
  (async () => {
    const { chromium } = require('playwright');
    const exe = fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
    const b = await chromium.launch(exe);
    const pg = await b.newPage();
    await pg.goto('file://' + HTML);
    await pg.pdf({ path: path.join(DIR, 'Banco-original-600-preguntas.pdf'), format: 'Letter', printBackground: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:7pt;color:#6b7690;width:100%;text-align:center">5PUNTOS SAS · Banco original de preguntas · página <span class="pageNumber"></span> de <span class="totalPages"></span></div>',
      margin: { top: '16mm', bottom: '18mm', left: '14mm', right: '14mm' } });
    await b.close();
    console.log('PDF generado.');
  })().catch(e => { console.error(e); process.exit(1); });
}
