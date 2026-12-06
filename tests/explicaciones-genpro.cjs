/* M1 (5 de diciembre de 2026): cuenta las explicaciones repetidas de los distractores de GENPRO.
   Falla si:
   - algún distractor no tiene explicación;
   - dos distractores de la misma pregunta comparten explicación;
   - una misma explicación sirve para opciones distintas (señal de explicación genérica);
   - queda alguna de las explicaciones genéricas de antes;
   - algún enunciado tiene nombres de personas.
   Uso: node tests/explicaciones-genpro.cjs [--detalle] */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'juego', 'banco-rs68.js'), 'utf8') + ';this.G=GENPRO;this.B=BANK', ctx);
const G = ctx.G;
const detalle = process.argv.includes('--detalle');

const GENERICAS = [
  'Ese conector expresa otra relación entre las ideas.', 'Ese derecho no es el que se afecta aquí.',
  'Es un dato que puede verificarse.', 'Es formal, pero cambia el sentido del mensaje original.',
  'No se relaciona con la idea principal.', 'No es un derecho fundamental reconocido por la Constitución.',
  'Expresa una valoración personal; no puede comprobarse.', 'Pertenece a otra rama u órgano.',
  'Esa preposición no se usa con esta expresión de tiempo.', 'Ese mecanismo tiene otra definición.',
  'No corresponde a la situación descrita.', 'No se ajusta al sentido de la oración.',
  'Esa relación no describe cómo se conectan las ideas.', 'No tiene apoyo en el texto.',
  'Esa acción deteriora la convivencia o evade la responsabilidad.', 'No coincide con la estructura del condicional.',
  'Esa rama cumple funciones distintas.', 'Verifica el planteamiento.',
];
const NOMBRES = /\b(Ana|Laura|Pedro|Marta|Sam|Tom|Mary|Tomás|Andrés|Mariana|Juan|Sara|Julián|Camila|Daniel|Martín|Pablo|Mateo|Lina|Daniela|Felipe|Valeria|María)\b/;

let fallos = 0;
const F = m => { fallos++; if (detalle || fallos <= 15) console.error('FAIL:', m); };
const usos = new Map();
let distractores = 0;

for (const q of G) {
  if (NOMBRES.test(q.enunciado)) F(q.id + ': nombre de persona en el enunciado');
  const propias = new Set();
  for (const o of q.opciones) {
    if (o.id === q.respuesta) continue;
    distractores++;
    const w = String(o.why || '').trim();
    if (!w) { F(q.id + ' ' + o.id + ': distractor sin explicación'); continue; }
    if (GENERICAS.includes(w)) F(q.id + ' ' + o.id + ': explicación genérica «' + w + '»');
    if (propias.has(w)) F(q.id + ': dos distractores con la misma explicación');
    propias.add(w);
    if (!usos.has(w)) usos.set(w, new Set());
    usos.get(w).add(o.texto);
  }
}
const repetidas = [...usos.entries()].filter(([, s]) => s.size > 1);
for (const [w, s] of repetidas) F('la misma explicación sirve para ' + s.size + ' opciones distintas: «' + w.slice(0, 90) + '»');

/* informativo: banco curado */
const usosB = new Map();
for (const q of ctx.B) for (const o of q.opciones) if (o.id !== q.respuesta && o.why) {
  if (!usosB.has(o.why)) usosB.set(o.why, new Set());
  usosB.get(o.why).add(o.texto);
}
const repB = [...usosB.values()].filter(s => s.size > 1).length;

console.log('GENPRO: ' + G.length + ' preguntas, ' + distractores + ' distractores, ' + usos.size + ' explicaciones distintas, ' + repetidas.length + ' compartidas entre opciones distintas');
console.log('Banco curado (informativo): ' + usosB.size + ' explicaciones distintas, ' + repB + ' compartidas entre opciones distintas');
if (fallos) { console.error('\n✗ ' + fallos + ' fallo(s)'); process.exit(1); }
console.log('✓ explicaciones de GENPRO: todas propias, sin genéricas ni nombres de personas');
