/* Genera la beta (public/juego/beta.html) a partir del juego canonico.
   Uso: node tools/generar-beta.cjs        (escribe el archivo)
        node tools/generar-beta.cjs --check (falla si el archivo no esta al dia; lo usa npm test)

   La beta es el mismo juego con:
   - el diseno "noche azul" (tools/beta/estilo.css), inspirado en los bocetos de diciembre de 2026;
   - sin mascota: queda solo el punto con colores, ojos, boca y accesorio (avatar);
   - las ideas nuevas de docs/planeacion/IDEAS-NUEVAS-2026-12-10.md (tools/beta/modulo.js);
   - sin nube, sin service worker y con datos aparte ('retosaberbeta.*'): no crea cuentas
     reales ni se mezcla con el progreso del juego en el mismo dispositivo.
   El juego de produccion (Reto-Saber.html) no cambia. */
const fs = require('fs')
const path = require('path')
const { canonico, RAIZ } = require('./juego-portable.cjs')

const DESTINO = path.join(RAIZ, 'public/juego/beta.html')
const ESTILO = path.join(__dirname, 'beta/estilo.css')
const MODULO = path.join(__dirname, 'beta/modulo.js')

function falla(msg) { throw new Error('generar-beta: ' + msg) }

// Reemplazo que debe ocurrir: si el juego cambia y el texto ya no esta, la beta falla en vez de quedar a medias.
function cambia(html, de, a) {
  if (!html.includes(de)) falla('no se encontro: ' + de.slice(0, 80))
  return html.split(de).join(a)
}

function beta(html) {
  const nube = html.match(/window\.RS_NUBE=\{url:'([^']*)',clave:'([^']*)'\};/)
  if (!nube) falla('no se encontro window.RS_NUBE en el juego')
  let out = html
    // 1. Sin nube y con datos aparte (igual que la demo).
    .replace(nube[0], "window.RS_NUBE={url:'',clave:''};")
    // El aviso de correo usa una variable local K ('retosaber.verif') que no es la clave del
    // progreso: se renombra antes, para que la sustitucion de K de abajo no la toque.
    .replace("var K='retosaber.verif';", "var KVER='retosaber.verif';")
    .replace("localStorage.getItem(K)||'null')", "localStorage.getItem(KVER)||'null')")
    .replace('v?localStorage.setItem(K,JSON.stringify(v)):localStorage.removeItem(K)', 'v?localStorage.setItem(KVER,JSON.stringify(v)):localStorage.removeItem(KVER)')
    .replace(/'retosaber\./g, "'retosaberbeta.")
    .replace(/localStorage\.(getItem|setItem|removeItem)\((KS?)(?=[,)|])/g,
      (_, m, k) => `localStorage.${m}(${k === 'K' ? "'retosaberbeta.v3'" : "'retosaberbeta.sesion'"}`)
    .replace('clave:K,', "clave:'retosaberbeta.v3',")
    .replace("indexedDB.open('retosaber',", "indexedDB.open('retosaberbeta',")
    .replace('<link rel="manifest" href="../manifest.json">', '<meta name="robots" content="noindex,nofollow">')
    .replace(/<title>Reto 5aber[^<]*<\/title>/, '<title>Reto 5aber · Beta</title>')
  // 2. Sin service worker: la beta siempre se carga fresca y no toca la cache del juego real.
  out = cambia(out, "if('serviceWorker' in navigator&&(location.protocol", "if(false&&('serviceWorker' in navigator)&&(location.protocol")
  // 3. Sin mascota: siempre el punto; el editor arranca en colores y no ofrece formas de animales.
  out = cambia(out, "const f=FORMAS.includes(c.f)?c.f:'punto';", "const f='punto';")
  out = cambia(out, "var RSCAT='f';", "var RSCAT='c';")
  out = cambia(out, "['f','forma','forma'],", '')
  out = cambia(out, "CATS.some(x=>x[0]===RSCAT))?RSCAT:'f'", "CATS.some(x=>x[0]===RSCAT))?RSCAT:'c'")
  out = cambia(out, "CATS.some(x=>x[0]===v))?v:'f'", "CATS.some(x=>x[0]===v))?v:'c'")
  out = out.replace(/Tu mascota/g, 'Tu avatar').replace(/tu mascota/g, 'tu avatar').replace(/La mascota crece/g, 'El avatar crece')

  if (!out.includes("var KVER='retosaberbeta.verif';")) falla('no se encontro el aviso de correo (variable K local)')
  if (out.includes('sb_publishable_')) falla('la clave quedo dentro de la beta')
  if (/'retosaber\.|Item\(KS?\b|clave:K,|indexedDB\.open\('retosaber'/.test(out)) falla('quedaron claves de almacenamiento del juego real')

  const bloque = '<style>\n' + fs.readFileSync(ESTILO, 'utf8') + '\n</style>\n<script>\n' + fs.readFileSync(MODULO, 'utf8') + '\n</script>\n'
  const fin = out.lastIndexOf('</body>')
  if (fin < 0) falla('no se encontro </body>')
  out = out.slice(0, fin) + bloque + out.slice(fin)
  return '<!-- GENERADO por tools/generar-beta.cjs a partir de juego/Reto-Saber.html. No editar a mano. -->\n' + out
}

module.exports = { beta, DESTINO }

if (require.main === module) {
  const nuevo = beta(canonico())
  if (process.argv.includes('--check')) {
    const actual = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, 'utf8') : ''
    if (actual !== nuevo) {
      console.error('La beta no esta al dia: corre node tools/generar-beta.cjs')
      process.exit(1)
    }
    console.log('beta al dia')
  } else {
    fs.writeFileSync(DESTINO, nuevo)
    console.log('Beta generada: ' + path.relative(RAIZ, DESTINO))
  }
}
