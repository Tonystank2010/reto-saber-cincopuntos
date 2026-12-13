// v98: reglas de los recordatorios push (sin dependencias, se prueban con node).
// Dias en UTC, igual que day() del juego: el dia del juego cambia a las 7 p. m. de Colombia.

// 11-dic (pedido de la duena): cinco avisos al dia. Horas de Colombia: manana 9:15, media 11:30,
// almuerzo 13:20, tarde 15:40 y racha 17:30 (un solo aviso de racha: se quito el del juego).
// Para no hostigar: nadie recibe avisos si ya estudio hoy, los avisos extra solo llegan a quien
// estudio hace 1 o 2 dias, y la preferencia "Solo racha" deja unicamente el aviso de racha.
// Aparte, y sin contar en los cinco, hay un aviso especial de la liga (ver avisosLiga).
export const FRANJAS = ['manana', 'media', 'almuerzo', 'tarde', 'racha']
export const FRANJAS_RACHA = ['racha']
/** @typedef {{uid:string,streak:number,last:number,pr:number,pf:string}} PerfilPush */

/** @param {string} franja @param {PerfilPush} p @param {number} hoy @returns {boolean} */
export function reglasFranja(franja, p, hoy) {
  if (p.pf === 'nunca') return false
  if (p.last >= hoy) return false // ya estudio hoy: nada
  if (p.pf === 'pocas' && !FRANJAS_RACHA.includes(franja)) return false
  const dias = p.last > 0 ? hoy - p.last : 9999
  if (FRANJAS_RACHA.includes(franja)) return p.streak >= 1 && dias === 1 && p.pr <= 0
  if (franja !== 'manana') return dias <= 2 // tarde y los avisos extra: solo a quien estudio hace 1 o 2 dias
  // manana: cada vez menos a quien lleva dias sin entrar
  if (dias <= 2) return true
  if (dias <= 6) return hoy % 2 === 0
  if (dias <= 13) return hoy % 7 === 0
  if (dias <= 30) return hoy % 14 === 0
  return false
}

/** @type {Record<string, [string, string][]>} */
const TEXTOS = {
  manana: [
    ['Tu reto de hoy te espera', 'Una lección de 5 minutos ya suma para tu examen.'],
    ['Pregunta del día', 'Entra, responde y gana XP antes de que se te pase la mañana.'],
    ['Un paso más en tu camino', 'Tu siguiente lección está lista. ¿La empiezas?'],
    ['Practica con el banco 5puntos', 'Diez preguntas al azar de tu área más débil, sin vidas ni tiempo.'],
    ['Hoy cuenta', 'Pocos minutos al día hacen la diferencia en el Saber.']
  ],
  tarde: [
    ['5 minutos cuentan', 'Haz una lección corta y avanza en tu camino.'],
    ['Repasa tus errores', 'Tu cuadernillo de errores tiene preguntas por dominar.'],
    ['Tu liga se mueve', 'Gana XP hoy para no quedarte atrás esta semana.'],
    ['Pausa activa para tu cerebro', 'Una ronda de tarjetas: 15 preguntas, sin vidas.']
  ],
  media: [
    ['Un respiro para aprender', 'Cinco preguntas y vuelves a lo tuyo con otra energía.'],
    ['¿Ya hiciste tu lección de hoy?', 'Aún estás a tiempo de sumar XP y mantener tu ritmo.'],
    ['Tu liga te está mirando', 'Gana XP ahora y sube posiciones esta semana.']
  ],
  almuerzo: [
    ['Después del almuerzo, una lección', 'Diez minutos de práctica suman más de lo que parece.'],
    ['Repaso rápido', 'Revisa una pregunta que fallaste y quédate con la explicación.'],
    ['Pregunta de la hora', 'Entra, responde y gana monedas para la tienda.']
  ],
  racha: [
    ['Tu racha de {n} días está en peligro', 'Quedan pocas horas: completa una lección para conservarla.'],
    ['No pierdas tus {n} días seguidos', 'Una lección rápida basta para mantener la racha.']
  ]
}

/** @param {string} franja @param {PerfilPush} p @param {number} hoy @returns {[string, string]} */
export function mensaje(franja, p, hoy) {
  const lista = TEXTOS[franja] || TEXTOS.manana
  let h = 0
  for (const c of p.uid) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const t = lista[(hoy + h) % lista.length]
  return [t[0].replace('{n}', String(p.streak)), t[1].replace('{n}', String(p.streak))]
}

// ---- Aviso especial de la liga (fines de semana) ----
// Entrada: los miembros de UNA liga en la semana en curso, [{uid, wxp, pf}]. Se avisa a quien
// esta en la zona de descenso (los 3 ultimos), al ultimo puesto seguro, a quienes pueden alcanzar
// el ascenso (los 3 primeros) y a los 3 primeros si alguien los esta alcanzando. Un solo aviso por
// persona. ALCANCE es la diferencia de XP que se puede cerrar con unas 2 lecciones.
export const ALCANCE_LIGA = 150
export const ZONA_LIGA = 3
/** @param {{uid:string,wxp:number,pf?:string}[]} miembros @param {number} [alcance] @returns {{uid:string,tipo:string,titulo:string,cuerpo:string}[]} */
export function avisosLiga(miembros, alcance = ALCANCE_LIGA) {
  const m = miembros.slice().sort((a, b) => b.wxp - a.wxp || (a.uid < b.uid ? -1 : 1))
  const n = m.length
  if (n < 2 * ZONA_LIGA + 1) return [] // liga muy pequena: sin ascenso ni descenso claros
  const salvo = n - ZONA_LIGA // ultimo puesto seguro (indice 0-based = n-ZONA_LIGA-1)
  const out = []
  m.forEach((p, i) => {
    if (p.pf === 'nunca' || p.pf === 'pocas') return
    const pos = i + 1
    let r = null
    if (pos > salvo) { // zona de descenso
      const falta = m[salvo - 1].wxp - p.wxp + 1
      r = falta <= alcance
        ? ['sube', 'Estás a ' + falta + ' XP de salvarte del descenso', 'Vas en el puesto ' + pos + ' de ' + n + '. Una o dos lecciones hoy y conservas tu liga.']
        : ['riesgo', 'Estás en zona de descenso de tu liga', 'Vas en el puesto ' + pos + ' de ' + n + '. Gana XP hoy para intentar quedarte en tu liga.']
    } else if (pos === salvo) { // ultimo puesto seguro
      const rival = m[salvo]
      const ventaja = p.wxp - rival.wxp
      if (rival && ventaja <= alcance) r = ['defiende', 'Te pueden bajar de liga', 'Vas en el puesto ' + pos + ' de ' + n + ' y quien viene detrás está a solo ' + ventaja + ' XP. Suma una lección para asegurar tu puesto.']
    } else if (pos <= ZONA_LIGA) { // zona de ascenso
      const rival = m[ZONA_LIGA] // el 4.o
      const ventaja = p.wxp - rival.wxp
      if (pos === ZONA_LIGA && ventaja <= alcance) r = ['defiendeAscenso', 'Te pueden quitar el ascenso', 'Vas en el puesto ' + pos + ' y el cuarto está a ' + ventaja + ' XP. Suma XP hoy para subir a la siguiente liga.']
      else if (pos < ZONA_LIGA && ventaja <= alcance) r = ['defiendeAscenso', 'Tu ascenso está en riesgo', 'Vas en el puesto ' + pos + ' y te están alcanzando (' + ventaja + ' XP). Una lección más y lo aseguras.']
    } else { // puestos intermedios: pueden alcanzar el ascenso
      const falta = m[ZONA_LIGA - 1].wxp - p.wxp + 1
      if (falta <= alcance) r = ['asciende', 'Estás a ' + falta + ' XP de subir de liga', 'Vas en el puesto ' + pos + ' de ' + n + '. Con una o dos lecciones entras al top 3 y asciendes.']
    }
    if (r) out.push({ uid: p.uid, tipo: r[0], titulo: r[1], cuerpo: r[2] })
  })
  return out
}

// ---- 13-dic (M12 del tablero): aviso especial de liga los fines de semana ----
// Formula de semana del juego (wk = floor((day()+3)/7), dia UTC), aqui en
// milisegundos, para que servidor y juego acuerden la misma semana sin duplicar
// logica en dos archivos.
/** @param {number} ms @returns {number} */
export const semanaDe = ms => Math.floor((Math.floor(ms / 864e5) + 3) / 7)

/**
 * De las filas de progreso (una por usuario, como las lee el servidor) a los
 * avisos de liga listos para enviar. Agrupa por liga de la semana en curso y
 * delega en avisosLiga (posiciones, zona de descenso y ascenso).
 * - Excluye baneados (igual que rs_liga) y a quien no tenga suscripcion push.
 * - Las preferencias las aplica avisosLiga: solo pf "normal" recibe;
 *   "nunca" y "pocas" quedan fuera.
 * - Un solo aviso por persona: lo garantiza avisosLiga.
 * @param {{uid:string,liga:number,wk:number,wxp:number,pf:string,baneado?:boolean,conPush:boolean}[]} filas
 * @param {number} semana
 * @returns {{uid:string,tipo:string,titulo:string,cuerpo:string}[]}
 */
export function avisosLigaDeFilas(filas, semana) {
  const porLiga = new Map()
  for (const f of filas || []) {
    if (!f || f.baneado || !f.conPush) continue
    if (f.liga === null || f.liga === undefined || f.wk !== semana) continue
    if (!porLiga.has(f.liga)) porLiga.set(f.liga, [])
    porLiga.get(f.liga).push({ uid: f.uid, wxp: Number(f.wxp) || 0, pf: String(f.pf || 'normal') })
  }
  const out = []
  for (const miembros of porLiga.values()) {
    for (const a of avisosLiga(miembros)) out.push(a)
  }
  return out
}

// 5-dic (A10, SSRF): solo se envian avisos a los servicios de push conocidos. Es la misma regla
// que el CHECK push_endpoint_servicio_conocido de la migracion 20261205100000; aqui protege
// tambien mientras esa migracion no este aplicada.
const RE_ENDPOINT = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.notify\.windows\.com)\//
/** @param {string} endpoint @returns {boolean} */
export function endpointPermitido(endpoint) {
  return typeof endpoint === 'string' && endpoint.length <= 2048 && RE_ENDPOINT.test(endpoint)
}
