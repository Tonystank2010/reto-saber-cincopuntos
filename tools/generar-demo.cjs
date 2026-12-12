/* v99: genera la version de demostracion (public/juego/demo.html) a partir del juego canonico.
   Uso: node tools/generar-demo.cjs        (escribe el archivo)
        node tools/generar-demo.cjs --check (falla si el archivo no esta al dia; lo usa la CI)

   La demo es el mismo juego con estos limites:
   - sin cuentas en la nube (no crea usuarios en Supabase) y datos guardados aparte
     (claves 'retosaberdemo.*'), asi no se mezcla con el progreso real del dispositivo;
   - solo las primeras lecciones de cada area y sin simulacro, duelos, ficha, nube ni avisos;
   - un interruptor en Supabase (tabla public.demo_control) que la duena enciende o apaga,
     con fecha de vencimiento y numero de lecciones; ademas, una fecha tope fija en el archivo.
   La configuracion de la demo esta en CONFIG; el modulo del navegador, en tools/demo/modulo.js. */
const fs = require('fs')
const path = require('path')
const { canonico, RAIZ } = require('./juego-portable.cjs')

const DESTINO = path.join(RAIZ, 'public/juego/demo.html')
const MODULO = path.join(__dirname, 'demo/modulo.js')

// Tope fijo: aunque el interruptor de Supabase diga "activa", la demo no abre despues de esta fecha.
const CONFIG = { venceMax: '2027-03-31', leccionesMax: 5, horasCache: 72 }

function falla(msg) { throw new Error('generar-demo: ' + msg) }

function demo(html) {
  const nube = html.match(/window\.RS_NUBE=\{url:'([^']*)',clave:'([^']*)'\};/)
  if (!nube) falla('no se encontro window.RS_NUBE en el juego')
  const [lineaNube, url, clave] = nube
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) falla('URL de Supabase inesperada')
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(clave)) falla('la demo solo acepta la clave publicable (nunca service_role)')

  const cfg = Object.assign({}, CONFIG, { control: { url, clave } })
  const modulo = fs.readFileSync(MODULO, 'utf8')
  let out = html
    // 1. Sin nube: el juego queda en modo local (no crea cuentas reales).
    .replace(lineaNube, "window.RS_NUBE={url:'',clave:''};")
    // 2. Datos aparte del juego real en el mismo dispositivo.
    // El aviso de correo usa una variable local K ('retosaber.verif') que no es la clave del
    // progreso: se renombra antes, para que la sustitucion de K de abajo no la toque.
    .replace("var K='retosaber.verif';", "var KVER='retosaber.verif';")
    .replace("localStorage.getItem(K)||'null')", "localStorage.getItem(KVER)||'null')")
    .replace('v?localStorage.setItem(K,JSON.stringify(v)):localStorage.removeItem(K)', 'v?localStorage.setItem(KVER,JSON.stringify(v)):localStorage.removeItem(KVER)')
    .replace(/'retosaber\./g, "'retosaberdemo.")
    // K y KS (progreso y sesion) se declaran como const en banco-rs68.js, compartido con el
    // juego real: en la demo se sustituyen sus usos por las claves propias.
    .replace(/localStorage\.(getItem|setItem|removeItem)\((KS?)(?=[,)|])/g,
      (_, m, k) => `localStorage.${m}(${k === 'K' ? "'retosaberdemo.v3'" : "'retosaberdemo.sesion'"}`)
    .replace('clave:K,', "clave:'retosaberdemo.v3',")
    .replace("indexedDB.open('retosaber',", "indexedDB.open('retosaberdemo',")
    // 3. No se instala como app ni aparece en buscadores.
    .replace('<link rel="manifest" href="../manifest.json">', '<meta name="robots" content="noindex,nofollow">')
    .replace(/<title>Reto 5aber[^<]*<\/title>/, '<title>Reto 5aber · Demostración</title>')

  if (!out.includes("var KVER='retosaberdemo.verif';")) falla('no se encontro el aviso de correo (variable K local)')
  if (out.includes('sb_publishable_')) falla('la clave quedo dentro del juego de la demo')
  if (/'retosaber\.|Item\(KS?\b|clave:K,|indexedDB\.open\('retosaber'/.test(out)) falla('quedaron claves de almacenamiento del juego real')

  const bloque = '<script>window.RS_DEMO=' + JSON.stringify(cfg) + ';\n' + modulo + '\n</script>\n'
  const fin = out.lastIndexOf('</body>')
  if (fin < 0) falla('no se encontro </body>')
  out = out.slice(0, fin) + bloque + out.slice(fin)
  return '<!-- GENERADO por tools/generar-demo.cjs a partir de juego/Reto-Saber.html. No editar a mano. -->\n' + out
}

module.exports = { demo, CONFIG, DESTINO }

if (require.main === module) {
  const nuevo = demo(canonico())
  if (process.argv.includes('--check')) {
    const actual = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, 'utf8') : ''
    // Windows: el archivo del repositorio puede tener CRLF y el generador escribe LF.
    const sinCR = s => s.replace(/\r\n/g, '\n')
    if (sinCR(actual) !== sinCR(nuevo)) {
      console.error('La demo no esta al dia: corre node tools/generar-demo.cjs')
      process.exit(1)
    }
    console.log('demo al dia')
  } else {
    fs.writeFileSync(DESTINO, nuevo)
    console.log('Demo generada: ' + path.relative(RAIZ, DESTINO))
  }
}
