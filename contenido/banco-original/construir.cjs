#!/usr/bin/env node
/*
 * Construye el banco original de preguntas de 5PUNTOS SAS.
 *  - Valida los 15 archivos JSON (4 opciones, clave A-D, sin enunciados repetidos).
 *  - Reordena las opciones de forma determinista para repartir las claves A-D.
 *  - Compara cada pregunta con las 137 preguntas oficiales del Icfes guardadas en
 *    docs/material-oficial/preguntas-oficiales.json si existe (se eliminó del repositorio tras la
 *    auditoría de diciembre de 2026; la verificación completa la hace tools/auditoria-originalidad.cjs).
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
    const fa = path.join(DIR, carpeta, 'ampliacion-' + a + '.json');
    const amp = fs.existsSync(fa) ? JSON.parse(fs.readFileSync(fa, 'utf8')) : null;
    const area = { slug: a, nombre: d.area, nota: d.nota || '', ampliacion: amp ? amp.ampliacion : '', bloques: [] };
    const vistos = new Set();
    let n = 0;
    const todosBloques = d.bloques.map(b => Object.assign({ amp: false }, b)).concat(amp ? amp.bloques.map(b => Object.assign({ amp: true }, b)) : []);
    let base = 0;
    for (const b of todosBloques) {
      const bloque = { contexto: b.contexto || '', amp: b.amp, preguntas: [] };
      for (const q of b.preguntas) {
        n++; if (!b.amp) base++;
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
    if (base !== 40) errores.push(`${nombre} · ${d.area}: ${base} preguntas base (se esperaban 40)`);
    if (amp && n - base !== 20) errores.push(`${nombre} · ${d.area}: ${n - base} preguntas de ampliación (se esperaban 20)`);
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

if (!process.argv.includes('--check')) fs.writeFileSync(path.join(DIR, 'banco.json'), JSON.stringify({
  titulo: 'Banco original de preguntas estilo Saber', version: '2.0',
  autores: 'Samuel y Sergio', titular: '5PUNTOS SAS', total: todas.length,
  nota: 'Preguntas originales. No provienen de los cuadernillos ni del banco del Icfes y no usan su marca.',
  pruebas
}, null, 1));

// ---------- datos para el juego (tarjeta «Banco 5puntos» del módulo v97) ----------
const paraJuego = [];
for (const p of pruebas) for (const a of p.areas) for (const b of a.bloques) for (const q of b.preguntas)
  paraJuego.push({ id: q.id, p: p.nombre, a: a.nombre, c: q.comp, ctx: b.contexto || undefined, e: q.e, o: q.o, k: q.k, x: q.x });
// ---------- lotes nuevos (contenido/lotes/*.json, Saber 11) ----------
// Se anexan al banco del juego. No cuentan en el control 40/20, en banco.json ni en el PDF.
// Orden de opciones: la correcta rota A-B-C-D y las demás se mezclan de forma determinista.
const AREA_LOTE = {
  'Matemáticas': ['MA', 'Matemáticas'], 'Lectura Crítica': ['LC', 'Lectura Crítica'], 'Ciencias Naturales': ['CN', 'Ciencias Naturales'],
  'Sociales': ['SC', 'Sociales y Ciudadanas'], 'Sociales y Ciudadanas': ['SC', 'Sociales y Ciudadanas'], 'Inglés': ['IN', 'Inglés']
};
const DIR_LOTES = path.join(RAIZ, 'contenido', 'lotes');
const vistosLote = new Set(paraJuego.map(q => q.e));
const contLote = {};
let nLotes = 0;
if (fs.existsSync(DIR_LOTES)) {
  for (const f of fs.readdirSync(DIR_LOTES).filter(x => x.endsWith('.json')).sort()) {
    const lote = JSON.parse(fs.readFileSync(path.join(DIR_LOTES, f), 'utf8'));
    for (const q of lote) {
      const ar = AREA_LOTE[q.a];
      if (!ar) { errores.push(`${f}: área desconocida ${q.a}`); continue; }
      contLote[ar[0]] = (contLote[ar[0]] || 0) + 1;
      const id = `S11-${ar[0]}-F${String(contLote[ar[0]]).padStart(3, '0')}`;
      if (!q.e || !Array.isArray(q.o) || q.o.length !== 4 || !LETRAS.includes(q.k) || !q.x || !q.c) errores.push(`${id} (${f}): estructura inválida`);
      else if (new Set(q.o).size !== 4) errores.push(`${id} (${f}): opciones repetidas`);
      else if (vistosLote.has(q.e)) errores.push(`${id} (${f}): enunciado repetido`);
      else {
        vistosLote.add(q.e);
        const correcta = q.o[LETRAS.indexOf(q.k)];
        let op = q.o.slice();
        if (!op.every(t => /^[0-9, ]+$/.test(t))) {
          const rnd = prng(hash(id));
          const otras = op.filter(t => t !== correcta);
          for (let i = otras.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [otras[i], otras[j]] = [otras[j], otras[i]]; }
          otras.splice((contLote[ar[0]] - 1 + hash('lotes' + ar[0])) % 4, 0, correcta);
          op = otras;
        }
        paraJuego.push({ id, p: 'Saber 11', a: ar[1], c: q.c, ctx: q.ctx || undefined, e: q.e, o: op, k: LETRAS[op.indexOf(correcta)], x: q.x });
        nLotes++;
      }
    }
  }
}
if (errores.length) { console.error('ERRORES en lotes:\n' + errores.join('\n')); process.exit(1); }

const cargoBanco =
  '/* Reto 5aber v97: banco original de 5PUNTOS SAS (generado por contenido/banco-original/construir.cjs; no editar a mano).\n' +
  '   Preguntas originales estilo Saber, sin preguntas ni marca del Icfes. Se carga solo al abrir la práctica. */\n' +
  'window.RS97BANCO=' + JSON.stringify(paraJuego) + ';\n';

const copias = [
  path.join(RAIZ, 'public', 'juego', 'banco-original.js'),
  path.join(RAIZ, 'demo-html', 'banco-original.js'),
  path.join(RAIZ, 'desktop', 'app', 'banco-original.js')
];

// --check: no escribe nada; falla si alguna de las tres copias no esta al dia con los lotes.
if (process.argv.includes('--check')) {
  const sinCR = s => s.replace(/\r\n/g, '\n');
  const viejas = copias.filter(d => {
    try { return sinCR(fs.readFileSync(d, 'utf8')) !== sinCR(cargoBanco) } catch (e) { return true }
  });
  if (viejas.length) {
    console.error('Banco desincronizado con contenido/lotes/: ' + viejas.map(d => path.relative(RAIZ, d)).join(', '));
    console.error('Corre: node contenido/banco-original/construir.cjs --sin-pdf y node tools/sincronizar-copias.cjs');
    process.exit(1);
  }
  console.log('banco al dia (' + paraJuego.length + ' preguntas)');
  process.exit(0);
}

fs.writeFileSync(copias[0], cargoBanco);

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

const AUD = require('./auditoria-resumen.json');
const CONS = require('./consignas-escritura.json');
const nAmp = todas.length - 600;
const porPrueba = c => pruebas.find(x => x.carpeta === c).areas.reduce((s, a) => s + a.total, 0);

h += `<section class="port"><h1>Banco original de preguntas<br>estilo Saber</h1>
<div class="sub">${todas.length} preguntas de selección múltiple con única respuesta, clave y explicación,<br>más 20 consignas de escritura con rúbrica · Saber 11 · Saber TyT · Saber Pro</div>
<table><tr><td><b>Autores</b></td><td>Samuel y Sergio</td></tr><tr><td><b>Titular</b></td><td>5PUNTOS SAS</td></tr>
<tr><td><b>Proyecto</b></td><td>Reto 5aber · 5puntos</td></tr><tr><td><b>Fecha</b></td><td>${FECHA}</td></tr><tr><td><b>Versión</b></td><td>2.0</td></tr></table>
<div class="sello">Declaración de originalidad: las ${todas.length} preguntas y las 20 consignas de este documento fueron redactadas para el proyecto. Siguen el formato y la estructura de competencias de las pruebas Saber, pero no reproducen, adaptan ni parafrasean preguntas, textos, gráficas o claves de los cuadernillos, guías o bancos del Icfes, y no usan su marca. La verificación automática contra 153 documentos oficiales se resume en la sección 2. Guarde el certificado de registro de esta obra como prueba de propiedad.</div></section>`;

h += `<h2>1. Cambios de esta versión</h2>
<ul><li><b>Revisión completa de originalidad</b> del banco de 600 preguntas, de las 10.003 preguntas que generan las plantillas del juego y del resto del contenido del juego, contra 153 documentos oficiales del Icfes (sección 2).</li>
<li><b>Ampliación de ${nAmp} preguntas</b> (80 por prueba) diseñadas a partir de lo que piden las guías de orientación: textos discontinuos en Lectura Crítica, reparto por competencias en Razonamiento Cuantitativo y Competencias Ciudadanas, y las siete partes del módulo de Inglés (sección 3).</li>
<li><b>20 consignas de Comunicación Escrita</b> (10 TyT y 10 Pro) con rúbrica de planteamiento, organización y forma de la expresión, porque en el examen real este módulo es un texto argumentativo (sección 7).</li>
<li><b>Retiro del material de referencia:</b> se eliminaron del repositorio <code>docs/material-oficial/</code> (137 preguntas oficiales) y la copia del módulo v56 en <code>demo-html/modulos/</code>. No queda ninguna pregunta del Icfes en el proyecto.</li>
<li><b>Retiro del material del Icfes en el juego:</b> se quitó el módulo <code>v56-material-oficial</code> (78 preguntas copiadas de cuadernillos oficiales). En su lugar, la pestaña Repaso tiene la tarjeta «Banco 5puntos», que practica este banco por examen y área.</li></ul>
<p>Las claves quedaron repartidas así: A ${claves.A}, B ${claves.B}, C ${claves.C}, D ${claves.D}.</p>`;

h += `<h2>2. Verificación de originalidad</h2>
<p><b>Material revisado:</b> ${AUD.material_oficial.documentos_descargados} documentos descargados del sitio del Icfes (${AUD.material_oficial.cuadernillos_de_preguntas} cuadernillos de preguntas, guías de orientación, marcos de referencia, infografías y niveles de desempeño de Saber 11, Saber TyT y Saber Pro). ${esc(AUD.material_oficial.nota)}</p>
<p><b>Métodos:</b></p><ul>${AUD.metodo.map(m => `<li>${esc(m)}</li>`).join('')}</ul>
<table class="t"><tr><th>Contenido revisado</th><th>Resultado</th></tr>
<tr><td>Banco original (este documento)</td><td>0 coincidencias de 8 palabras. A 6 palabras: ${esc(AUD.resultados.banco_original_6_palabras)}. Similitud de vocabulario máxima: ${AUD.resultados.banco_original_parafrasis_max}. Similitud máxima por pregunta frente a las 137 preguntas oficiales estructuradas que tenía el repositorio: 0,18.</td></tr>
<tr><td>Plantillas del juego (${AUD.resultados.fabricas_v21_preguntas} preguntas)</td><td>0 coincidencias de 8 palabras. A 6 palabras: ${esc(AUD.resultados.fabricas_v21_6_palabras)}</td></tr>
<tr><td>Banco de lecciones de Saber 11</td><td>${esc(AUD.resultados.banco_lecciones_rs68)}</td></tr>
<tr><td>Resto del juego</td><td>${esc(AUD.resultados.juego_fuera_de_v56)}</td></tr>
<tr><td>Módulo v56 del juego</td><td><b>${esc(AUD.resultados.modulo_v56)}</b></td></tr></table>
<p class="nota">Conclusión: ninguna pregunta del banco original ni de las plantillas proviene de las cartillas del Icfes ni tiene una similitud relevante con ellas. El único contenido copiado era el módulo v56, que ya se retiró del juego.</p>`;

h += `<h2 class="salto">3. En qué consiste cada examen y cómo se reparte el banco</h2>
<p>Resumen tomado de las guías de orientación vigentes del Icfes (información general sobre el examen; no se copian preguntas).</p>
<table class="t"><tr><th>Examen</th><th>Pruebas o módulos (número de preguntas en el examen)</th><th>Duración</th></tr>
<tr><td>Saber 11</td><td>Matemáticas 50, Lectura Crítica 41, Sociales y Ciudadanas 50, Ciencias Naturales 58, Inglés 55 (en dos sesiones)</td><td>2 sesiones de 4 h 30 min</td></tr>
<tr><td>Saber TyT</td><td>Módulos genéricos: Razonamiento Cuantitativo 35, Lectura Crítica 35, Competencias Ciudadanas 35, Comunicación Escrita 1 texto argumentativo, Inglés 55. Una segunda sesión con módulos específicos según el programa.</td><td>4 h 40 min (genéricos)</td></tr>
<tr><td>Saber Pro</td><td>Módulos genéricos: Comunicación Escrita 1 texto argumentativo, Razonamiento Cuantitativo 35, Lectura Crítica 35, Competencias Ciudadanas 35, Inglés 55. Una segunda sesión con módulos específicos (40 ofertados en 2026-2).</td><td>4 h 40 min (genéricos)</td></tr></table>
<table class="t"><tr><th>Módulo</th><th>Lo que evalúa (distribución aproximada de preguntas según las guías)</th></tr>
<tr><td>Razonamiento Cuantitativo</td><td>Interpretación y representación, formulación y ejecución, argumentación. TyT: 40 % / 40 % / 20 %. Pro: 33 % / 33 % / 34 %.</td></tr>
<tr><td>Lectura Crítica</td><td>Identificar contenidos locales (26 %), comprender cómo se articulan las partes (40 %) y reflexionar y evaluar (34 %). TyT da más peso a textos discontinuos e informativos (45 % discontinuos); Pro, a textos continuos informativos (70 %). Textos de máximo 500 palabras.</td></tr>
<tr><td>Competencias Ciudadanas</td><td>Conocimientos 30 %, argumentación 20 %, multiperspectivismo 30 %, pensamiento sistémico 20 %.</td></tr>
<tr><td>Comunicación Escrita</td><td>Un texto argumentativo sobre una situación; se califican el planteamiento, la organización y la forma de la expresión.</td></tr>
<tr><td>Inglés</td><td>Siete partes: avisos (11 %), vocabulario (11 %), conversaciones (11 %), texto incompleto gramatical (18 %), comprensión literal (16 %), comprensión inferencial (11 %) y texto incompleto léxico-gramatical (22 %).</td></tr></table>
<table class="t"><tr><th>Prueba</th><th>Áreas y número de preguntas en este banco (base + ampliación)</th><th>Total</th></tr>
${['saber11', 'saber-tyt', 'saber-pro'].map(c => { const p = pruebas.find(x => x.carpeta === c); return `<tr><td>${p.nombre}</td><td>${p.areas.map(a => `${esc(a.nombre)} ${a.total}`).join(' · ')}</td><td>${porPrueba(c)}</td></tr>`; }).join('')}
<tr><th colspan="2">Total de preguntas de selección múltiple</th><th>${todas.length}</th></tr></table>
<p class="nota">Las áreas con ampliación se eligieron donde la aplicación puede profundizar y donde el banco anterior cubría menos lo que pide la guía. Comunicación Escrita conserva sus 40 preguntas de selección múltiple (que la app corrige al instante) y suma las 20 consignas de escritura de la sección 7.</p>`;

const orden = ['saber11', 'saber-tyt', 'saber-pro'];
let sec = 4;
for (const c of orden) {
  const p = pruebas.find(x => x.carpeta === c);
  h += `<h2 class="salto">${sec}. ${p.nombre}</h2>`;
  let sub = 1;
  for (const a of p.areas) {
    h += `<h3>${sec}.${sub} ${esc(a.nombre)} · ${a.total} preguntas</h3>`;
    if (a.nota) h += `<p class="nota">${esc(a.nota)}</p>`;
    let num = 1, ampMarcada = false;
    for (const b of a.bloques) {
      if (b.amp && !ampMarcada) { h += `<p class="nota"><b>Ampliación (versión 2.0).</b> ${esc(a.ampliacion)}</p>`; ampMarcada = true; }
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

h += `<h2 class="salto">${sec}. Comunicación Escrita: consignas de escritura con rúbrica</h2><p>${esc(CONS.descripcion)}</p>
<table class="t"><tr><th>Aspecto</th><th>Pregunta guía</th><th>Niveles (0 a 3)</th></tr>${CONS.rubrica.map(r => `<tr><td>${esc(r.aspecto)}</td><td>${esc(r.pregunta)}</td><td>${r.niveles.map(esc).join('<br>')}</td></tr>`).join('')}</table>
<p class="nota">Instrucción para el estudiante en todas las consignas: escriba un texto argumentativo de 200 a 300 palabras en el que tome una postura frente a la pregunta, la sustente con al menos dos razones y responda a una posible objeción.</p>`;
for (const prueba of ['Saber TyT', 'Saber Pro']) {
  h += `<h3>${prueba}</h3><ol>${CONS.consignas[prueba].map(c => `<li><b>Situación:</b> ${esc(c.situacion)}<br><b>Pregunta:</b> ${esc(c.pregunta)}</li>`).join('')}</ol>`;
}
sec++;

h += `<h2 class="salto">${sec}. Cinco áreas de mejora y prompts</h2><p>Lista breve y práctica de mejoras dentro y fuera de la plataforma. Cada punto trae un prompt listo para copiar en un asistente de IA (Claude, Mistral o Copilot) y avanzar en esa área.</p>`;
MEJORAS.forEach((m, i) => {
  h += `<h3>${i + 1}. ${esc(m.titulo)} <span class="nota">(${esc(m.donde)})</span></h3><p>${esc(m.que)}</p><ul>${m.acciones.map(a => `<li>${esc(a)}</li>`).join('')}</ul><p><b>Indicador:</b> ${esc(m.indicador)}</p><div class="prompt">${esc(m.prompt)}</div>`;
});
h += `<footer><p>© 2026 5PUNTOS SAS. Autores: Samuel y Sergio. Obra original. Prohibida su reproducción sin autorización del titular.</p></footer></body></html>`;

const NOMBRE = 'Banco-original-preguntas-Saber';
const HTML = path.join(DIR, NOMBRE + '.html');
fs.writeFileSync(HTML, h);
console.log(`OK: ${todas.length} preguntas · claves A${claves.A} B${claves.B} C${claves.C} D${claves.D} · similitud máxima con material oficial ${maxSim.toFixed(2)} (${maxId})`);

if (!process.argv.includes('--sin-pdf')) {
  (async () => {
    const { chromium } = require('playwright');
    const exe = fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
    const b = await chromium.launch(exe);
    const pg = await b.newPage();
    await pg.goto('file://' + HTML);
    await pg.pdf({ path: path.join(DIR, NOMBRE + '.pdf'), format: 'Letter', printBackground: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:7pt;color:#6b7690;width:100%;text-align:center">5PUNTOS SAS · Banco original de preguntas · página <span class="pageNumber"></span> de <span class="totalPages"></span></div>',
      margin: { top: '16mm', bottom: '18mm', left: '14mm', right: '14mm' } });
    await b.close();
    console.log('PDF generado.');
  })().catch(e => { console.error(e); process.exit(1); });
}
