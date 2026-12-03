/* Modulo de la demostracion (v99). Lo inserta tools/generar-demo.cjs al final de
   public/juego/demo.html; lee window.RS_DEMO. No editar demo.html a mano. */
(function () {
  'use strict'
  var C = window.RS_DEMO || {}
  var CK = 'retosaberdemo.control'
  var BLOQ = { sim: 1, simc: 1, simb: 1, duel: 1, ficha: 1, rs61nube: 1, pushon: 1, rs79banco: 1, ro: 1 }
  // En la demo solo hay lecciones: los cuentos (accion ro y pestana Cuentos) quedan fuera.
  function esCuentos (a, b) { return a === 'ro' || (a === 'tab' && b.getAttribute('data-v') === 'cuentos') }
  var estado = null
  var bloqueo = 'verificando'

  function hoy () {
    var d = new Date()
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)
  }
  function fechaLarga (iso) {
    var m = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
    var p = String(iso).split('-')
    return p.length === 3 ? (+p[2]) + ' de ' + m[+p[1] - 1] + ' de ' + p[0] : iso
  }
  function normalizar (f) {
    var max = (C.leccionesMax | 0) || 5
    return {
      activa: !!f && f.activa === true,
      vence: /^\d{4}-\d{2}-\d{2}$/.test(String(f && f.vence).slice(0, 10)) ? String(f.vence).slice(0, 10) : '',
      lecciones: Math.max(1, Math.min(max, (f && f.lecciones) | 0 || 1)),
      mensaje: f && typeof f.mensaje === 'string' ? f.mensaje.slice(0, 200) : ''
    }
  }
  // null = se puede usar; si no, el motivo del cierre
  function decidir (e) {
    if (!e) return 'sin-verificar'
    if (!e.activa) return 'apagada'
    var h = hoy()
    if (!e.vence || h > e.vence || h > C.venceMax) return 'vencida'
    return null
  }
  function limite () { return estado ? estado.lecciones : 1 }
  function vence () {
    if (!estado || !estado.vence) return C.venceMax
    return estado.vence < C.venceMax ? estado.vence : C.venceMax
  }

  function leerCache () {
    try {
      var c = JSON.parse(localStorage.getItem(CK) || 'null')
      if (c && typeof c.t === 'number' && Date.now() - c.t < C.horasCache * 36e5 && Date.now() >= c.t) return c
    } catch (e) {}
    return null
  }
  function guardarCache (e) {
    try { localStorage.setItem(CK, JSON.stringify({ activa: e.activa, vence: e.vence, lecciones: e.lecciones, mensaje: e.mensaje, t: Date.now() })) } catch (x) {}
  }

  /* ---------- interfaz ---------- */
  var css = document.createElement('style')
  css.textContent =
    '#rsdemo-cierre{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.92);color:#fff;font:16px/1.5 system-ui,sans-serif}' +
    '#rsdemo-cierre .c{max-width:420px;text-align:center}#rsdemo-cierre h2{margin:0 0 8px;font-size:22px}' +
    '#rsdemo-cierre button{margin-top:14px;padding:10px 18px;border-radius:12px;border:0;font:inherit;font-weight:700;cursor:pointer}' +
    '#rsdemo-marca{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:2147482000;pointer-events:none;padding:2px 10px;border-radius:999px;background:#1e293b;color:#fff;font:600 12px/1.6 system-ui,sans-serif;opacity:.9;white-space:nowrap}' +
    '#rsdemo-aviso{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:2147482500;max-width:calc(100% - 32px);padding:10px 14px;border-radius:12px;background:#1e293b;color:#fff;font:15px/1.4 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)}' +
    '#app .rsdemo-lk{opacity:.45}'
  document.head.appendChild(css)

  var marca = document.createElement('div')
  marca.id = 'rsdemo-marca'
  marca.setAttribute('data-rsdemo', 'marca')
  document.body.appendChild(marca)

  var tAviso = 0
  function aviso (txt) {
    var a = document.getElementById('rsdemo-aviso')
    if (!a) { a = document.createElement('div'); a.id = 'rsdemo-aviso'; a.setAttribute('role', 'status'); document.body.appendChild(a) }
    a.textContent = txt
    clearTimeout(tAviso)
    tAviso = setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a) }, 4000)
    try { var live = document.getElementById('live'); if (live) live.textContent = txt } catch (e) {}
  }

  var TEXTOS = {
    verificando: ['Abriendo la demostración', 'Estamos comprobando que la demostración esté disponible.'],
    'sin-verificar': ['La demostración necesita internet', 'Conéctate a internet para abrirla. Después funciona unos días sin conexión.'],
    apagada: ['Demostración no disponible', 'Esta demostración está pausada en este momento.'],
    vencida: ['La demostración terminó', 'Gracias por probar Reto Saber.']
  }
  function pintarCierre () {
    var app = document.getElementById('app')
    var cierre = document.getElementById('rsdemo-cierre')
    if (!bloqueo) {
      if (cierre) cierre.parentNode.removeChild(cierre)
      if (app) app.inert = false
      marca.textContent = 'Demostración · ' + limite() + ' lecciones por área · hasta el ' + fechaLarga(vence())
      return
    }
    if (app) app.inert = true
    marca.textContent = 'Demostración'
    if (!cierre) {
      cierre = document.createElement('div')
      cierre.id = 'rsdemo-cierre'
      cierre.setAttribute('role', 'dialog')
      cierre.setAttribute('aria-modal', 'true')
      cierre.setAttribute('aria-labelledby', 'rsdemo-t')
      document.body.appendChild(cierre)
    }
    var t = TEXTOS[bloqueo] || TEXTOS.apagada
    cierre.setAttribute('data-rsdemo', bloqueo)
    cierre.innerHTML = ''
    var caja = document.createElement('div'); caja.className = 'c'
    var h = document.createElement('h2'); h.id = 'rsdemo-t'; h.textContent = t[0]
    var p = document.createElement('p'); p.textContent = (bloqueo !== 'verificando' && estado && estado.mensaje) ? estado.mensaje : t[1]
    caja.appendChild(h); caja.appendChild(p)
    if (bloqueo === 'sin-verificar') {
      var b = document.createElement('button'); b.textContent = 'Reintentar'; b.setAttribute('data-rsdemo', 'reintentar')
      b.addEventListener('click', function () { bloqueo = 'verificando'; pintarCierre(); verificar() })
      caja.appendChild(b)
    }
    cierre.appendChild(caja)
  }

  function aplicar (e) {
    estado = e
    bloqueo = decidir(e)
    pintarCierre()
    marcar()
  }

  /* ---------- interruptor en Supabase ---------- */
  var enCurso = false
  function verificar () {
    var c = C.control || {}
    if (enCurso) return
    if (!c.url || !c.clave || typeof fetch !== 'function') { sinRed(); return }
    enCurso = true
    // Sin filtro por id: anon solo puede leer estas cuatro columnas (filtrar por id da 401) y la
    // tabla admite una sola fila. tests/unit/demo.test.cjs comprueba que no se use otra columna.
    fetch(c.url + '/rest/v1/demo_control?select=activa,vence,lecciones,mensaje&limit=1', {
      headers: { apikey: c.clave, Accept: 'application/json' },
      cache: 'no-store'
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status)
      return r.json()
    }).then(function (filas) {
      enCurso = false
      // Sin fila = apagada (borrar la fila tambien cierra la demo).
      var e = normalizar(Array.isArray(filas) && filas[0] ? filas[0] : { activa: false })
      guardarCache(e)
      aplicar(e)
    }).catch(function () { enCurso = false; sinRed() })
  }
  function sinRed () {
    var c = leerCache()
    if (c) aplicar(normalizar(c))
    else { estado = null; bloqueo = 'sin-verificar'; pintarCierre() }
  }

  /* ---------- limites dentro del juego ---------- */
  function gi (b) { return +(String(b.getAttribute('data-v') || '').split('|')[2]) }
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-a]') : null
    if (!b) return
    var a = b.getAttribute('data-a')
    var no = null
    if (bloqueo) no = 'La demostración no está disponible.'
    else if (esCuentos(a, b)) no = 'En la demostración solo están las lecciones; los cuentos vienen en la versión completa.'
    else if (BLOQ[a]) no = 'Esta función no está en la demostración.'
    else if (a === 'les' && gi(b) >= limite()) no = 'En la demostración puedes jugar las primeras ' + limite() + ' lecciones de cada área.'
    if (no) { ev.stopImmediatePropagation(); ev.preventDefault(); aviso(no) }
  }, true)

  function marcar () {
    var app = document.getElementById('app')
    if (!app) return
    // Si por cualquier camino se llega a la pestana Cuentos o al lector de un cuento (S.R, que solo
    // abre la accion ro), se vuelve al Camino.
    try { if (typeof S !== 'undefined' && (S.tab === 'cuentos' || S.R)) { if (S.tab === 'cuentos') S.tab = 'camino'; S.R = null; render(); return } } catch (e) {}
    var nodos = app.querySelectorAll('[data-a]')
    for (var i = 0; i < nodos.length; i++) {
      var b = nodos[i]
      var a = b.getAttribute('data-a')
      var fuera = !!BLOQ[a] || esCuentos(a, b) || (a === 'les' && gi(b) >= limite())
      if (fuera && !b.classList.contains('rsdemo-lk')) { b.classList.add('rsdemo-lk'); b.setAttribute('aria-disabled', 'true') }
      if (!fuera && b.classList.contains('rsdemo-lk')) { b.classList.remove('rsdemo-lk'); b.removeAttribute('aria-disabled') }
    }
  }
  try {
    var app0 = document.getElementById('app')
    if (app0 && window.MutationObserver) new MutationObserver(marcar).observe(app0, { childList: true, subtree: true })
  } catch (e) {}

  /* ---------- arranque ---------- */
  var c0 = leerCache()
  if (c0) aplicar(normalizar(c0))
  else pintarCierre()
  verificar()
  setInterval(verificar, 30 * 60 * 1000)
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') verificar() })

  window.RSDEMO = {
    verificar: verificar,
    estado: function () { return { estado: estado, bloqueo: bloqueo, limite: limite() } },
    // Funciones puras para las pruebas unitarias (tests/unit/demo.test.cjs).
    _puro: { normalizar: normalizar, decidir: decidir, fechaLarga: fechaLarga }
  }
})()
