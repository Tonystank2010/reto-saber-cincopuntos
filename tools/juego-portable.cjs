/* v85: transforma el juego canonico (rutas relativas, para GitHub Pages)
   en la copia portable (rutas absolutas, para demo-html/ y desktop/app/).
   Fuente unica de la transformacion: la usan el test y el sincronizador. */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CANONICO = path.join(RAIZ, 'public/juego/Reto-Saber.html');

function canonico() {
  return fs.readFileSync(CANONICO, 'utf8');
}

function portable(html) {
  return html
    .replace('<link rel="manifest" href="../manifest.json">', '<link rel="manifest" href="/manifest.json">')
    .replace("const LEGAL=new URL('../',location.href).href.replace(/\\/$/,'');", "const LEGAL=(location.origin&&location.origin.indexOf('http')===0)?location.origin:'https://reto-saber-cincopuntos.vercel.app';")
    .replace("const BASE=new URL('../',location.href).href.replace(/\\/$/,'');", "const BASE=(location.origin&&location.origin.indexOf('http')===0)?location.origin:'https://reto-saber-cincopuntos.vercel.app';")
    .replace("navigator.serviceWorker.register('../sw.js'", "navigator.serviceWorker.register('/sw.js'")
    .replace("s.src='../vendor/supabase.js';", "s.src='/vendor/supabase.js';");
}

module.exports = { canonico, portable, RAIZ };
