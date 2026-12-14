/* v99: pruebas de vulnerabilidades estaticas (sin red ni base de datos).
   Uso: node tests/seguridad.cjs
   Revisa todo el repositorio versionado:
   1. Secretos: claves privadas, service_role, tokens de GitHub/AWS/Stripe/Mistral/OpenAI,
      claves VAPID privadas y claves secretas de Supabase.
   2. Cliente: solo la clave publicable de Supabase, sin correos personales, sin eval,
      new Function ni document.write, scripts externos solo de hosts permitidos.
   3. Cabeceras: CSP obligatoria y estricta en vercel.json, identica en el servidor E2E,
      y las demas cabeceras de seguridad.
   4. SQL: toda funcion SECURITY DEFINER fija search_path, toda tabla nueva activa RLS,
      y anon nunca recibe permisos de escritura.
   5. Edge Functions: el envio push exige service role o JWT y no confia en el grado del cuerpo. */
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const RAIZ = path.join(__dirname, '..')
let fallos = 0
let pruebas = 0
function check (nombre, ok, detalle) {
  pruebas++
  if (ok) { console.log('  ✓ ' + nombre); return }
  fallos++
  console.log('  ✗ ' + nombre + (detalle ? '\n      ' + detalle : ''))
}
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8')

// Archivos versionados (texto). Se excluyen binarios y dependencias.
const BINARIO = /\.(png|jpe?g|gif|webp|ico|pdf|xlsx|docx|pptx|zip|woff2?|ttf|mp3|mp4|lock)$/i
const archivos = execSync('git ls-files', { cwd: RAIZ, encoding: 'utf8' })
  .split('\n').filter(f => f && !BINARIO.test(f) && fs.existsSync(path.join(RAIZ, f)) && fs.statSync(path.join(RAIZ, f)).size < 8e6)

// ---------------------------------------------------------------- 1. secretos
console.log('1. Secretos en el repositorio')
const SECRETOS = [
  ['clave privada PEM', /-----BEGIN (RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/],
  ['token de GitHub', /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b/],
  ['clave de AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['clave secreta de Stripe', /\b(sk|rk)_live_[A-Za-z0-9]{20,}\b/],
  ['clave secreta de Supabase', /\bsb_secret_[A-Za-z0-9_-]{20,}\b/],
  ['clave de OpenAI/Anthropic', /\bsk-(proj-|ant-)?[A-Za-z0-9_-]{32,}\b/],
  ['clave VAPID privada con valor', /VAPID_PRIVADA\s*[=:]\s*["'][A-Za-z0-9_-]{40,}["']/],
  ['URL de Postgres con contrasena real', /postgres(ql)?:\/\/[^:\s/]+:(?!postgres@|\$|\{|<|tu_|password@|PASSWORD|\*)[^@\s]{6,}@(?!127\.0\.0\.1|localhost)/]
]
function jwtRol (t) {
  try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString('utf8')).role || '' } catch (e) { return '' }
}
const hallazgos = {}
for (const f of archivos) {
  const txt = leer(f)
  for (const [nombre, re] of SECRETOS) if (re.test(txt)) (hallazgos[nombre] = hallazgos[nombre] || []).push(f)
  for (const t of txt.match(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g) || []) {
    if (jwtRol(t) === 'service_role') (hallazgos['JWT service_role'] = hallazgos['JWT service_role'] || []).push(f)
  }
}
for (const nombre of [...SECRETOS.map(s => s[0]), 'JWT service_role']) {
  check('sin ' + nombre, !hallazgos[nombre], (hallazgos[nombre] || []).join(', '))
}
check('sin archivos .env reales versionados', !archivos.some(f => /(^|\/)\.env(\.|$)/.test(f) && !f.endsWith('.env.example')))

// ---------------------------------------------------------------- 2. cliente
console.log('2. Codigo que llega al navegador')
const cliente = archivos.filter(f => /^(public|demo-html|desktop\/app|src)\/.*\.(html|js|jsx)$/.test(f))
const conClave = []
const conJwt = []
for (const f of cliente) {
  const txt = leer(f)
  for (const m of txt.match(/\bsb_(publishable|secret)_[A-Za-z0-9_-]+/g) || []) if (!m.startsWith('sb_publishable_')) conClave.push(f)
  for (const t of txt.match(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g) || []) if (jwtRol(t) !== 'anon') conJwt.push(f)
}
check('el cliente solo usa la clave publicable de Supabase', conClave.length === 0, conClave.join(', '))
check('el cliente no lleva JWT con privilegios', conJwt.length === 0, conJwt.join(', '))

const DOMINIOS_PERSONALES = /[A-Za-z0-9._%+-]+@(gmail|hotmail|outlook|yahoo|icloud|live|protonmail)\.[a-z.]{2,}/gi
const correos = []
for (const f of cliente) for (const m of leer(f).match(DOMINIOS_PERSONALES) || []) correos.push(f + ': ' + m.replace(/^(.).*@/, '$1***@'))
check('sin correos personales en el cliente', correos.length === 0, correos.join(', '))

const PELIGROSO = /\beval\s*\(|new\s+Function\s*\(|document\.write\s*\(|setTimeout\s*\(\s*['"`]|setInterval\s*\(\s*['"`]/
const conPeligro = cliente.filter(f => /^public\//.test(f) && !/vendor\//.test(f) && PELIGROSO.test(leer(f)))
check('sin eval, new Function, document.write ni temporizadores con texto', conPeligro.length === 0, conPeligro.join(', '))

const HOSTS_OK = ['cdn.jsdelivr.net']
const externos = []
for (const f of cliente.filter(f => f.endsWith('.html'))) {
  for (const m of leer(f).matchAll(/<script[^>]+src=["'](https?:)?\/\/([^/"']+)/g)) if (!HOSTS_OK.includes(m[2])) externos.push(f + ': ' + m[2])
}
check('scripts externos solo de hosts permitidos', externos.length === 0, externos.join(', '))

const blank = []
for (const f of cliente.filter(f => f.endsWith('.html'))) {
  for (const m of leer(f).match(/<a\b[^>]*target=["']_blank["'][^>]*>/g) || []) if (!/rel=["'][^"']*noopener/.test(m)) blank.push(f)
}
check('enlaces target=_blank con rel=noopener', blank.length === 0, [...new Set(blank)].join(', '))

// ---------------------------------------------------------------- 3. cabeceras
console.log('3. Cabeceras de seguridad')
const vercel = JSON.parse(leer('vercel.json'))
const globales = {}
for (const h of (vercel.headers.find(x => x.source === '/(.*)') || { headers: [] }).headers) globales[h.key.toLowerCase()] = h.value
const csp = globales['content-security-policy'] || ''
check('CSP obligatoria (no solo reporte)', !!csp && !globales['content-security-policy-report-only'])
for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) check('CSP contiene ' + d, csp.includes(d))
check("CSP sin 'unsafe-eval' ni comodines sueltos", !/unsafe-eval/.test(csp) && !/(^|\s)\*(\s|;|$)/.test(csp) && !/https?:(\s|;|$)/.test(csp))
check('CSP conecta solo con el propio sitio, Supabase y Turnstile', /connect-src 'self' https:\/\/\*\.supabase\.co wss:\/\/\*\.supabase\.co https:\/\/challenges\.cloudflare\.com;/.test(csp))
check('CSP permite Turnstile solo en script, conexión y frame', /script-src[^;]*https:\/\/challenges\.cloudflare\.com/.test(csp) && /connect-src[^;]*https:\/\/challenges\.cloudflare\.com/.test(csp) && /(?:^|; )frame-src https:\/\/challenges\.cloudflare\.com(?:;|$)/.test(csp))
check('HSTS de al menos 6 meses', +((globales['strict-transport-security'] || '').match(/max-age=(\d+)/) || [0, 0])[1] >= 15552000)
check('X-Content-Type-Options: nosniff', globales['x-content-type-options'] === 'nosniff')
check('X-Frame-Options contra clickjacking', /^(DENY|SAMEORIGIN)$/.test(globales['x-frame-options'] || ''))
check('Referrer-Policy estricta', /strict-origin|no-referrer/.test(globales['referrer-policy'] || ''))
check('Permissions-Policy bloquea camara, microfono y ubicacion', /camera=\(\)/.test(globales['permissions-policy'] || '') && /microphone=\(\)/.test(globales['permissions-policy']) && /geolocation=\(\)/.test(globales['permissions-policy']))
// Windows: el archivo puede tener CRLF; se normaliza para comparar la CSP.
const e2e = leer('tools/servidor-e2e.cjs').replace(/\r\n/g, '\n')
const cspE2e = (e2e.match(/const CSP =([\s\S]*?)\n\n/) || ['', ''])[1].match(/"([^"]*)"/g)
check('el servidor E2E usa la misma CSP que produccion', !!cspE2e && cspE2e.map(s => s.slice(1, -1)).join('') === csp)
check('el servidor E2E impide salir de public/ (path traversal)', /startsWith\(path\.join\(RAIZ, 'public'\)\)/.test(e2e))
const cabecera = (fuente, clave) => ((vercel.headers.find(x => x.source === fuente) || { headers: [] }).headers.find(h => h.key.toLowerCase() === clave) || {}).value || ''
check('el banco se revalida en cada carga (no immutable con nombre fijo)', /must-revalidate|no-cache/.test(cabecera('/juego/banco-rs68.js', 'cache-control')) && !/immutable/.test(cabecera('/juego/banco-rs68.js', 'cache-control')))
const previews = archivos.filter(f => /^public\/preview-.*\.html$/.test(f))
check('las paginas de bocetos no se indexan (meta y X-Robots-Tag)', /noindex/.test(cabecera('/preview-(.*)', 'x-robots-tag')) && previews.every(f => /<meta name="robots" content="noindex/.test(leer(f))))

// ---------------------------------------------------------------- 4. SQL
console.log('4. Migraciones SQL')
const migraciones = archivos.filter(f => /^supabase\/migrations\/.*\.sql$/.test(f))
const sinPath = []
const sinRls = []
const anonEscribe = []
for (const f of migraciones) {
  const sql = leer(f).replace(/--[^\n]*/g, '')
  for (const m of sql.matchAll(/create\s+(or\s+replace\s+)?function\s+([\w."]+)\s*\(([\s\S]*?)\bas\s+\$(\w*)\$/gi)) {
    if (/security\s+definer/i.test(m[3]) && !/set\s+search_path/i.test(m[3])) sinPath.push(f + ': ' + m[2])
  }
  for (const m of sql.matchAll(/create\s+table\s+(if\s+not\s+exists\s+)?([\w."]+)/gi)) {
    const t = m[2].replace(/"/g, '')
    if (!/^public\./.test(t) && t.includes('.')) continue
    const nombre = t.replace(/^public\./, '')
    const rls = new RegExp('alter\\s+table\\s+(if\\s+exists\\s+)?(public\\.)?"?' + nombre + '"?\\s+enable\\s+row\\s+level\\s+security', 'i')
    if (!migraciones.some(g => rls.test(leer(g)))) sinRls.push(f + ': ' + t)
  }
  for (const m of sql.match(/grant\s+[^;]*?\s+to\s+[^;]*/gi) || []) {
    if (/\banon\b/i.test(m.split(/\s+to\s+/i).pop()) && /\b(insert|update|delete|truncate|all)\b/i.test(m.split(/\s+on\s+/i)[0])) anonEscribe.push(f)
  }
}
check('toda funcion SECURITY DEFINER fija search_path', sinPath.length === 0, sinPath.join(', '))
check('toda tabla de public activa RLS', sinRls.length === 0, sinRls.join(', '))
check('anon nunca recibe permisos de escritura', anonEscribe.length === 0, [...new Set(anonEscribe)].join(', '))

// ---------------------------------------------------------------- 5. Edge Functions
console.log('5. Edge Functions')
const push = leer('supabase/functions/enviar-push/index.ts')
check('enviar-push compara el bearer con la service role', /SUPABASE_SERVICE_ROLE_KEY/.test(push))
check('enviar-push valida el JWT del docente con auth.getUser', /auth\.getUser\(/.test(push))
check('enviar-push toma el grado del perfil, no del cuerpo', !/body\.grado|cuerpo\.grado|req\.json\(\)\)\.grado/.test(push))
check('enviar-push no registra claves en los logs', !/console\.(log|error)\([^)]*(VAPID_PRIVADA|SERVICE_ROLE|clave)/i.test(push))
const cfg = archivos.includes('supabase/config.toml') ? leer('supabase/config.toml') : ''
check('ninguna funcion desactiva verify_jwt', !/verify_jwt\s*=\s*false/.test(cfg))

console.log('\n' + (fallos ? 'seguridad FALLA: ' + fallos + ' de ' + pruebas : 'seguridad OK (' + pruebas + ' comprobaciones)'))
process.exit(fallos ? 1 : 0)
