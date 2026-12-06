// v98: reglas de los recordatorios push (sin dependencias, se prueban con node).
// Dias en UTC, igual que day() del juego: el dia del juego cambia a las 7 p. m. de Colombia.

export const FRANJAS = ['manana', 'tarde', 'racha']
/** @typedef {{uid:string,streak:number,last:number,pr:number,pf:string}} PerfilPush */

/** @param {string} franja @param {PerfilPush} p @param {number} hoy @returns {boolean} */
export function reglasFranja(franja, p, hoy) {
  if (p.pf === 'nunca') return false
  if (p.last >= hoy) return false // ya estudio hoy: nada
  if (p.pf === 'pocas' && franja !== 'racha') return false
  const dias = p.last > 0 ? hoy - p.last : 9999
  if (franja === 'racha') return p.streak >= 1 && dias === 1 && p.pr <= 0
  if (franja === 'tarde') return dias <= 2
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

// 5-dic (A10, SSRF): solo se envian avisos a los servicios de push conocidos. Es la misma regla
// que el CHECK push_endpoint_servicio_conocido de la migracion 20261205100000; aqui protege
// tambien mientras esa migracion no este aplicada.
const RE_ENDPOINT = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.notify\.windows\.com)\//
/** @param {string} endpoint @returns {boolean} */
export function endpointPermitido(endpoint) {
  return typeof endpoint === 'string' && endpoint.length <= 2048 && RE_ENDPOINT.test(endpoint)
}
