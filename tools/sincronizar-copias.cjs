/* v85: sincroniza las copias de distribucion con el juego canonico.
   Uso: node tools/sincronizar-copias.cjs */
const fs = require('fs');
const path = require('path');
const { canonico, portable, RAIZ } = require('./juego-portable.cjs');

const portableHtml = portable(canonico());
const destinos = [
  path.join(RAIZ, 'demo-html/Reto-Saber.html'),
  path.join(RAIZ, 'desktop/app/Reto-Saber.html')
];
destinos.forEach(d => fs.writeFileSync(d, portableHtml));
// v97: el banco original se carga aparte; cada copia lleva su archivo de datos
const banco = path.join(RAIZ, 'public/juego/banco-original.js');
if (fs.existsSync(banco)) destinos.forEach(d => fs.copyFileSync(banco, path.join(path.dirname(d), 'banco-original.js')));
// D1: el banco curado (banco-rs68.js) tambien viaja a cada copia; antes se copiaba a mano
const curado = path.join(RAIZ, 'public/juego/banco-rs68.js');
destinos.forEach(d => fs.copyFileSync(curado, path.join(path.dirname(d), 'banco-rs68.js')));
console.log('Copias sincronizadas: ' + destinos.map(d => path.relative(RAIZ, d)).join(', '));
// v99: la demostracion (public/juego/demo.html) tambien se regenera desde el juego canonico.
const { demo, DESTINO } = require('./generar-demo.cjs');
fs.writeFileSync(DESTINO, demo(canonico()));
console.log('Demo regenerada: ' + path.relative(RAIZ, DESTINO));
// La beta (public/juego/beta.html) tambien se regenera desde el juego canonico.
const gb = require('./generar-beta.cjs');
fs.writeFileSync(gb.DESTINO, gb.beta(canonico()));
console.log('Beta regenerada: ' + path.relative(RAIZ, gb.DESTINO));
