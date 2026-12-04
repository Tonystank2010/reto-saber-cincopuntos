const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { URL } = require('node:url')

const publicDir = path.join(__dirname, '..', 'public')
const site = new URL('https://tonystank2010.github.io/reto-saber-cincopuntos/')
const files = [
  'index.html',
  'landing.html',
  'juego/Reto-Saber.html',
  'juego/banco-rs68.js',
  'manifest.json',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'vendor/supabase.js',
  'sw.js',
  'legal/terminos.html',
  'legal/privacidad.html',
  'legal/cookies.html',
  'legal/quienes-somos.html'
]

function assertLocalUrl(source, url, label) {
  if (!url || url.includes('${') || /^(?:[a-z]+:|#|data:|blob:|javascript:)/i.test(url)) return
  const resolved = new URL(url, new URL(source, site))
  assert.ok(resolved.pathname.startsWith(site.pathname), `${label} escaped the Pages project path: ${url}`)
  const relative = decodeURIComponent(resolved.pathname.slice(site.pathname.length))
  if (relative) assert.ok(fs.existsSync(path.join(publicDir, relative)), `${label} points to missing file: ${url}`)
}

for (const file of files) {
  assert.ok(fs.existsSync(path.join(publicDir, file)), `missing published file: ${file}`)
}

for (const file of ['index.html', 'landing.html', 'juego/Reto-Saber.html', ...files.filter(file => file.startsWith('legal/'))]) {
  const html = fs.readFileSync(path.join(publicDir, file), 'utf8')
  for (const match of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    assertLocalUrl(file, match[1], file)
  }
}

const game = fs.readFileSync(path.join(publicDir, 'juego/Reto-Saber.html'), 'utf8')
for (const url of ['banco-rs68.js', '../manifest.json', '../sw.js', '../vendor/supabase.js']) {
  assertLocalUrl('juego/Reto-Saber.html', url, 'game')
}
assert.ok(game.includes("register('../sw.js'"), 'game service worker must remain under the project prefix')

for (const file of ['manifest.json', 'manifest.webmanifest']) {
  const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, file), 'utf8'))
  assertLocalUrl(file, manifest.start_url, `${file} start_url`)
  assertLocalUrl(file, manifest.scope, `${file} scope`)
  for (const icon of manifest.icons || []) assertLocalUrl(file, icon.src, `${file} icon`)
  for (const shortcut of manifest.shortcuts || []) {
    assertLocalUrl(file, shortcut.url, `${file} shortcut`)
    for (const icon of shortcut.icons || []) assertLocalUrl(file, icon.src, `${file} shortcut icon`)
  }
}

const sw = fs.readFileSync(path.join(publicDir, 'sw.js'), 'utf8')
assert.ok(sw.includes("new URL('./', self.location.href).pathname"), 'service worker must derive its project path')
assert.ok(sw.includes("'juego/Reto-Saber.html'"), 'service worker archive list is missing the game')
for (const file of files.filter(file => !file.endsWith('.html') || file.startsWith('legal/'))) {
  assert.ok(sw.includes(`'${file === 'index.html' ? 'index.html' : file}'`) || file === 'sw.js', `service worker archive list is missing ${file}`)
}

console.log('GitHub Pages project paths resolve to published files.')
