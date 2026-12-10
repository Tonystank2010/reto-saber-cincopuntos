/* Prueba del banco rotativo v21 (rediseño del 5 de diciembre de 2026).
   Comprueba que:
   1. cada plantilla generada da preguntas íntegras (4 opciones distintas, clave válida,
      explicación propia en cada opción incorrecta, sin NaN) en varias rondas de cifras;
   2. no hay preguntas generadas repetidas ni "la misma con otro nombre": sin nombres de
      personas y sin enunciados que solo cambian un nombre, un día o un número entre
      plantillas distintas;
   3. el ciclo de cada usuario respeta el examen (Saber 11, Pro y TyT no se mezclan), pone
      primero el banco curado de Básico a Avanzado y no repite preguntas dentro del ciclo;
   4. los sorteos por nivel no mueven el camino y repetir una lección no repite preguntas. */
const fs = require('fs');
const path = require('path');

global.NIV = ['Básico', 'Intermedio', 'Avanzado'];
global.shuf = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
global.window = global;
global.save = () => {};
let usu = {};
global.U = () => usu;
global.S = { exam: 'Saber 11' };

/* banco de prueba: curadas de Saber 11 y de Saber Pro en la misma área */
const mkq = (id, examen, area, nivel) => ({
  id, examen, area, nivel, competencia: 'x', enunciado: '¿Cuál es la idea ' + id.toLowerCase().replace(/\d/g, d => 'abcdefghij'[d]) + '?', explicacion: 'e',
  opciones: ['A', 'B', 'C', 'D'].map(l => ({ id: l, texto: id + '-' + l, why: l === 'A' ? '' : 'w' })), respuesta: 'A'
});
global.BANK = [];
for (const [ex, n] of [['Saber 11', 3], ['Saber Pro', 2], ['Saber TyT', 1]]) {
  for (const nivel of NIV) for (let i = 0; i < n; i++) BANK.push(mkq(ex.replace(/\s/g, '') + '-LC-' + nivel[0] + i, ex, 'Lectura Crítica', nivel));
}
/* dos «clones»: la misma pregunta con otro nombre y otros números */
const clon = (id, enun) => Object.assign(mkq(id, 'Saber 11', 'Matemáticas', 'Básico'), { enunciado: enun });
BANK.push(clon('CLON-1', 'Ana compra 3 cuadernos a $2.000. ¿Cuánto paga?'), clon('CLON-2', 'Luis compra 5 cuadernos a $1.500. ¿Cuánto paga?'));
global.XQ = [mkq('XQ-LC-1', 'Saber Pro / TyT', 'Lectura Crítica', 'Básico'), mkq('XQ-LC-1', 'Saber Pro / TyT', 'Lectura Crítica', 'Básico')];

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'juego', 'Reto-Saber.html'), 'utf8');
const mod = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('v21: banco rotativo'));
if (!mod) { console.error('FAIL: módulo v21 no encontrado'); process.exit(1); }
eval(mod);

const RS = window.RS10K;
let fails = 0;
const F = m => { fails++; console.error('FAIL:', m); };

/* 1 y 2: plantillas */
const NOMBRES = /\b(Ana|Camilo|Daniela|Esteban|Fernanda|Julián|Laura|Mateo|Nicolás|Valentina|Katherin|Yulian|Marcela|Andrés|Andés|Paola|Cristian|Diana|Sebastián|Luz|Hernán|Marta|Óscar|Paula|Ricardo|Sofía|Tomás|Elena|Jorge|Clara|Vera|Simón|Maria|María|Daniel|Cristina|Carlos|Teo|Sara)\b/;
const norma = s => String(s).toLowerCase().replace(/\$?[\d.,]+/g, '#').replace(/\s+/g, ' ').trim();
const formas = new Map();
for (const a of Object.keys(RS.plantillas)) {
  const P = RS.plantillas[a];
  const vistos = new Set();
  let n = 0;
  P.forEach((p, j) => {
    for (let ronda = 0; ronda < 4; ronda++) {
      for (let v = 0; v < p.vars; v++) {
        const q = p.g(ronda * p.vars + v);
        if (!q) { F(a + ' plantilla ' + j + ' variante ' + (ronda * p.vars + v) + ': no se pudo armar'); continue; }
        const t = q.opciones.map(o => o.texto);
        if (new Set(t).size !== 4) F(a + ' ' + j + ': opciones repetidas ' + t.join(' | '));
        if (!q.opciones.some(o => o.id === q.respuesta)) F(a + ' ' + j + ': clave inexistente');
        if (q.opciones.some(o => o.id !== q.respuesta && !String(o.why || '').trim())) F(a + ' ' + j + ': opción incorrecta sin explicación propia');
        if (q.opciones.some(o => o.id !== q.respuesta && /Verifica el planteamiento/.test(o.why))) F(a + ' ' + j + ': explicación genérica');
        if (!NIV.includes(q.nivel) || !q.explicacion) F(a + ' ' + j + ': nivel o explicación faltante');
        if (/NaN|undefined|Infinity/.test(JSON.stringify(q))) F(a + ' ' + j + ': valor inválido en ' + q.enunciado);
        if (NOMBRES.test(q.enunciado)) F(a + ' ' + j + ': nombre de persona en «' + q.enunciado + '»');
        if (ronda === 0) {
          if (vistos.has(q.enunciado)) F(a + ': enunciado repetido «' + q.enunciado + '»');
          vistos.add(q.enunciado); n++;
          /* la misma pregunta con otras cifras o nombres solo puede venir de la misma plantilla */
          const k = a + '|' + norma(q.enunciado), dueno = formas.get(k);
          if (dueno != null && dueno !== j) F(a + ': plantillas ' + dueno + ' y ' + j + ' dan la misma pregunta «' + q.enunciado + '»');
          formas.set(k, j);
        }
      }
    }
  });
  if (n !== RS.unicas[a]) F(a + ': únicas ' + n + ' ≠ ' + RS.unicas[a]);
  console.log(a + ': ' + P.length + ' plantillas, ' + n + ' preguntas distintas por ciclo');
}

/* 3: ciclo por examen, curadas primero y en orden de nivel */
const recorrer = (ex, a) => {
  S.exam = ex; usu = {};
  const largo = RS.orden(ex, a, 1, 0).length, salida = [];
  while (salida.length < largo) salida.push(...RS.tomar(a, null, Math.min(5, largo - salida.length)));
  return salida;
};
for (const [ex, propio, ajenos] of [['Saber 11', 'Saber11-', ['SaberPro-', 'SaberTyT-', 'XQ-']], ['Saber Pro', 'SaberPro-', ['Saber11-', 'SaberTyT-']], ['Saber TyT', 'SaberTyT-', ['Saber11-', 'SaberPro-']]]) {
  const s = recorrer(ex, 'Lectura Crítica');
  const ids = s.map(q => q.id);
  const curadas = BANK.filter(q => q.examen === ex && q.area === 'Lectura Crítica').length;
  if (ids.some(id => ajenos.some(p => id.startsWith(p)))) F(ex + ': aparecen preguntas de otro examen');
  if (!ids.slice(0, curadas).every(id => id.startsWith(propio))) F(ex + ': el ciclo no empieza por el banco curado del examen');
  const nv = s.slice(0, curadas).map(q => NIV.indexOf(q.nivel));
  if (nv.some((x, i) => i && x < nv[i - 1])) F(ex + ': el banco curado no va de Básico a Avanzado');
  if (new Set(s.map(q => q.enunciado)).size !== s.length) F(ex + ': preguntas repetidas dentro del ciclo');
  if (ex !== 'Saber 11' && ids.filter(id => id === 'XQ-LC-1').length !== 1) F(ex + ': la práctica del examen debe aparecer una sola vez');
  console.log(ex + ' · Lectura Crítica: ciclo de ' + s.length + ' preguntas sin repetir (' + curadas + ' curadas primero)');
}
for (const a of Object.keys(RS.plantillas)) {
  for (const ex of ['Saber 11', 'Saber Pro']) {
    S.exam = ex;
    if (!RS.orden(ex, a, 1, 0).length) continue;
    const s = recorrer(ex, a);
    if (new Set(s.map(q => q.enunciado)).size !== s.length) F(ex + ' · ' + a + ': repetidas dentro del ciclo');
  }
}

/* 3b: la misma pregunta con otro nombre sale una sola vez por ciclo y se turna entre ciclos */
{
  S.exam = 'Saber 11'; usu = {};
  const vistos = [];
  for (let c = 0; c < 2; c++) {
    const largo = RS.orden('Saber 11', 'Matemáticas', 1, c).length, ids = [];
    let n = 0;
    while (n < largo) { const t = RS.tomar('Matemáticas', null, Math.min(5, largo - n)); n += t.length; ids.push(...t.map(q => q.id)); }
    const cl = ids.filter(id => id.startsWith('CLON-'));
    if (cl.length !== 1) F('ciclo ' + c + ': los clones aparecen ' + cl.length + ' veces (debe ser 1)');
    vistos.push(...cl);
  }
  if (new Set(vistos).size !== 2) F('los clones no se turnan entre ciclos: ' + vistos.join(', '));
  else console.log('Clones con otro nombre: uno por ciclo, se turnan (' + vistos.join(' → ') + ')');
}

/* 4: sorteos por nivel y repetición de lecciones */
S.exam = 'Saber 11'; usu = {};
RS.tomar('Matemáticas', null, 5);
const antes = JSON.stringify(usu.b10k['Saber 11|Matemáticas'].p);
const dificiles = RS.tomar('Matemáticas', 2, 5);
if (dificiles.some(q => q.nivel !== 'Avanzado')) F('el sorteo de nivel Avanzado trajo otro nivel');
if (JSON.stringify(usu.b10k['Saber 11|Matemáticas'].p) !== antes) F('el sorteo por nivel movió el camino');
const primera = RS.tomar('Matemáticas', null, 5).map(q => q.enunciado);
const segunda = RS.tomar('Matemáticas', null, 5).map(q => q.enunciado);
if (primera.filter(x => segunda.includes(x)).length) F('dos lecciones seguidas trajeron preguntas repetidas');

if (fails) { console.error('\n✗ ' + fails + ' fallo(s)'); process.exit(1); }
console.log('\n✓ v21 OK: sin nombres ni preguntas repetidas, ciclos por examen y en orden de nivel');
