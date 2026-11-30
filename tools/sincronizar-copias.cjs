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
console.log('Copias sincronizadas: ' + destinos.map(d => path.relative(RAIZ, d)).join(', '));
