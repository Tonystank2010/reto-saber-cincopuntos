/* v63: contraste WCAG AA de temas de color y paletas de acento.
   Verifica los pares que usa la interfaz:
   - texto principal (--tx) y secundario (--mu) sobre fondo (--bg),
     tarjeta (--cd) y tarjeta secundaria (--cd2) de cada tema;
   - texto blanco sobre el acento de cada paleta (botones);
   - texto de acento sobre tarjeta (chips activos, botones .g).
   Fallo si el ratio < 4.5 (texto normal WCAG AA). */
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(RAIZ, 'public/juego/Reto-Saber.html'), 'utf8');

const lum = hex => {
  const c = hex.replace('#', '');
  const n = c.length === 3 ? c.split('').map(x => x + x).join('') : c;
  const [r, g, b] = [0, 2, 4].map(i => {
    let v = parseInt(n.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

const temas = [...html.matchAll(/:root\[data-fondo="([a-z]+)"\]\{([^}]*)\}/g)].map(m => {
  const vars = {};
  m[2].split(';').forEach(p => { const [k, v] = p.split(':'); if (k && v) vars[k.trim().replace(/^--/, '')] = v.trim(); });
  return { nombre: m[1], vars };
});
const palSrc = html.match(/var PALETAS=\[([\s\S]*?)\];/);
const paletas = [...(palSrc ? palSrc[1] : '').matchAll(/\{id:'([^']+)'[^}]*ac:'([^']+)'[^}]*acD:'([^']+)'/g)]
  .map(m => ({ id: m[1], ac: m[2], acD: m[3] }));

let fallos = 0;
const linea = (ok, detalle) => { if (!ok) { fallos++; console.log('\u2717 ' + detalle); } };

if (!temas.length || !paletas.length) { console.log('No se pudieron extraer temas/paletas'); process.exit(1); }

for (const t of temas) {
  const v = t.vars, oscura = lum(v.bg) < 0.2;
  for (const [fondo, nombre] of [[v.bg, 'bg'], [v.cd, 'cd'], [v.cd2, 'cd2']]) {
    linea(ratio(fondo, v.tx) >= 4.5, `tema ${t.nombre}: tx sobre ${nombre} = ${ratio(fondo, v.tx).toFixed(2)}`);
    linea(ratio(fondo, v.mu) >= 4.5, `tema ${t.nombre}: mu sobre ${nombre} = ${ratio(fondo, v.mu).toFixed(2)}`);
  }
  for (const p of paletas) {
    const ac = oscura ? p.acD : p.ac;
    const texto = oscura ? '#10142b' : '#ffffff';
    linea(ratio(texto, ac) >= 4.5, `paleta ${p.id}: texto de botón sobre ac (${ac}) = ${ratio(texto, ac).toFixed(2)}`);
    linea(ratio(v.cd, ac) >= 4.5, `tema ${t.nombre} + paleta ${p.id}: ac sobre tarjeta = ${ratio(v.cd, ac).toFixed(2)}`);
  }
}

console.log(`temas: ${temas.length}, paletas: ${paletas.length}`);
if (fallos) { console.log('CONTRASTE FALLA: ' + fallos + ' pares por debajo de 4.5'); process.exit(1); }
console.log('contraste OK (AA, texto normal)');
