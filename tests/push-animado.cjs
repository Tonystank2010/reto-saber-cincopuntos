// v121: diseno de los avisos. Los textos del servidor no llevan emojis; el service worker les pone uno
// segun el tema. El badge debe ser una silueta blanca sobre fondo transparente (si no, Android lo
// pinta como un cuadro blanco). El codigo fuente del sw.js no contiene emojis literales.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const raiz = path.join(__dirname, '..', 'public');
const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
let fallos = 0;
const ok = (n, c) => { console.log((c ? '\u2713 ' : '\u2717 ') + n); if (!c) fallos++; };

const bloque = sw.slice(sw.indexOf('const TEMAS'), sw.indexOf("self.addEventListener('push'"));
const animar = new Function(bloque + '\nreturn animar;')();
const a = animar({ titulo: 'Tu racha de 7 días está en peligro', cuerpo: 'Quedan pocas horas: completa una lección.' });
ok('racha: el título empieza con fuego', a.titulo.startsWith('\uD83D\uDD25 '));
ok('el cuerpo termina con un emoji de cierre', ['\u2728', '\uD83D\uDCAA', '\uD83D\uDE80', '\uD83D\uDCDA'].includes(Array.from(a.cuerpo).pop()));
ok('la acción del botón es corta y sin emojis', a.accion === 'Seguir con mi racha');
const b = animar({ titulo: 'Repaso de porcentajes', cuerpo: 'Nueva tarea de tu profesor.' });
ok('repaso: usa el cerebro', b.titulo.startsWith('\uD83E\uDDE0 '));
const c = animar({ titulo: '\uD83C\uDF89 Ya traía emoji', cuerpo: 'Texto \uD83D\uDE80' });
ok('no duplica emojis si el texto ya los trae', c.titulo === '\uD83C\uDF89 Ya traía emoji' && c.cuerpo === 'Texto \uD83D\uDE80');
const d = animar({});
ok('sin datos hay un texto por defecto animado', /^\uD83D\uDCDA /.test(d.titulo) && d.cuerpo.length > 20);
ok('el sw.js no tiene emojis literales', !/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(sw));
ok('el push usa el badge propio, no el icono lleno', /badge: BASE \+ 'badge-96\.png'/.test(sw) && sw.includes("'badge-96.png'"));

// badge-96.png: RGBA, con transparencia y solo pixeles blancos
const png = fs.readFileSync(path.join(raiz, 'badge-96.png'));
ok('badge-96.png es un PNG de 96x96 RGBA', png.readUInt32BE(16) === 96 && png.readUInt32BE(20) === 96 && png[25] === 6);
let off = 8, idat = [];
while (off < png.length) { const n = png.readUInt32BE(off), t = png.toString('ascii', off + 4, off + 8); if (t === 'IDAT') idat.push(png.slice(off + 8, off + 8 + n)); off += 12 + n; }
const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = 4, fila = 96 * bpp + 1;
let prev = Buffer.alloc(96 * bpp), trans = 0, color = 0, tot = 0;
for (let y = 0; y < 96; y++) {
  const f = raw[y * fila], cur = Buffer.from(raw.slice(y * fila + 1, (y + 1) * fila));
  for (let x = 0; x < cur.length; x++) {
    const A = x >= bpp ? cur[x - bpp] : 0, B = prev[x], C = x >= bpp ? prev[x - bpp] : 0;
    cur[x] = (cur[x] + (f === 0 ? 0 : f === 1 ? A : f === 2 ? B : f === 3 ? ((A + B) >> 1) : (() => { const p = A + B - C, pa = Math.abs(p - A), pb = Math.abs(p - B), pc = Math.abs(p - C); return pa <= pb && pa <= pc ? A : pb <= pc ? B : C; })())) & 255;
  }
  for (let x = 0; x < 96; x++) { const al = cur[x * 4 + 3]; tot++; if (al === 0) trans++; else if (al > 200 && (cur[x * 4] < 250 || cur[x * 4 + 1] < 250 || cur[x * 4 + 2] < 250)) color++; }
  prev = cur;
}
ok('el badge tiene más de un 40 % de píxeles transparentes', trans / tot > 0.4);
ok('los píxeles opacos del badge son blancos', color === 0);

if (fallos) { console.log('FALLOS: ' + fallos); process.exit(1); }
