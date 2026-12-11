// Edge Function resumen-acudientes (v102, 11-dic-2026).
// Cada semana (cron) envia a los acudientes de estudiantes menores de 18:
//   - si ya autorizaron: un resumen (dias de practica en 7 dias, preguntas y aciertos
//     de la semana) con el enlace a su panel /acudiente.html?t=<token>;
//   - si aun no autorizan: UNA sola vez, el correo que pide la autorizacion.
// Los datos salen de public.rs_resumen_acudientes() (solo service_role; migracion
// 20261211100000_llaves_y_acudientes.sql), que ademas guarda la foto de la semana.
//
// Envio: SMTP por el puerto 465 (las Edge Functions bloquean 25 y 587). Sirve una
// cuenta de Gmail con "contrasena de aplicacion" (gratis, unos 500 correos al dia)
// u otro proveedor SMTP. Secretos (supabase secrets set ...), NUNCA en el repositorio:
//   SMTP_HOST (p. ej. smtp.gmail.com), SMTP_USUARIO, SMTP_CLAVE, SMTP_DESDE (nombre y correo),
//   URL_JUEGO (p. ej. https://<dominio>), sin barra final.
// Despliegue (solo con autorizacion de la duena): supabase functions deploy resumen-acudientes
// Cron semanal: ver docs/ACUDIENTES-Y-LLAVES.md.
//
// Modo prueba: {"prueba": true} no escribe nada ni envia correos; devuelve cuantos saldrian.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts'

type Fila = { correo: string; token: string; autorizado: boolean; nombre: string | null; examen: string | null; dias: number; respuestas: number; aciertos: number }

const URL_SB = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const URL_JUEGO = (Deno.env.get('URL_JUEGO') || '').replace(/\/$/, '')

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const pct = (a: number, b: number) => b ? Math.round(a / b * 100) + ' %' : 'sin preguntas esta semana'

export function correo(f: Fila): { asunto: string; html: string; texto: string } {
  const panel = `${URL_JUEGO}/acudiente.html?t=${f.token}`
  const quien = f.nombre ? `«${f.nombre}»` : 'su estudiante'
  if (!f.autorizado) {
    const texto = `Hola. ${quien} creó una cuenta en Reto 5aber (práctica para las pruebas Saber) e indicó este correo como acudiente, porque tiene menos de 18 años.\n\nPara autorizar la cuenta y recibir cada semana un resumen de su práctica, abra: ${panel}\n\nSi no conoce a esta persona, ignore este mensaje: no volveremos a escribirle.`
    return { asunto: 'Reto 5aber: autorice la cuenta de su estudiante', texto,
      html: `<p>Hola.</p><p>${esc(quien)} creó una cuenta en <b>Reto 5aber</b> (práctica para las pruebas Saber) e indicó este correo como acudiente, porque tiene menos de 18 años.</p><p><a href="${esc(panel)}">Abrir el panel y autorizar</a></p><p style="color:#5b6b80">Si no conoce a esta persona, ignore este mensaje: no volveremos a escribirle.</p>` }
  }
  const texto = `Resumen semanal de ${quien} en Reto 5aber${f.examen ? ' (' + f.examen + ')' : ''}:\n- Días de práctica en los últimos 7 días: ${f.dias}\n- Preguntas respondidas: ${f.respuestas}\n- Aciertos: ${pct(f.aciertos, f.respuestas)}\n\nVer el panel: ${panel}`
  return { asunto: `Reto 5aber: ${f.dias} ${f.dias === 1 ? 'día' : 'días'} de práctica esta semana`, texto,
    html: `<p>Resumen semanal de ${esc(quien)} en <b>Reto 5aber</b>${f.examen ? ' (' + esc(f.examen) + ')' : ''}:</p><ul><li>Días de práctica en los últimos 7 días: <b>${f.dias}</b></li><li>Preguntas respondidas: <b>${f.respuestas}</b></li><li>Aciertos: <b>${esc(pct(f.aciertos, f.respuestas))}</b></li></ul><p><a href="${esc(panel)}">Ver el panel</a> · Desde el panel puede dejar de recibir este resumen.</p>` }
}

// Misma verificacion que enviar-push (4-dic): la clave del Vault (rs_service_role) puede
// no coincidir con la variable SUPABASE_SERVICE_ROLE_KEY; se acepta si es igual a la
// variable, a una de SUPABASE_SECRET_KEYS o si la API de administracion de Auth la acepta.
function rolDeJwt(t: string): string {
  try {
    const p = t.split('.')[1]
    if (!p) return ''
    const j = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((p.length + 3) % 4)))
    return String(j.role || '')
  } catch { return '' }
}
async function esClaveDeServicio(t: string): Promise<boolean> {
  if (t && t === SERVICE) return true
  try {
    const extra = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
    if (Object.values(extra).includes(t)) return true
  } catch { /* sin claves nuevas */ }
  if (!t.startsWith('sb_secret_') && rolDeJwt(t) !== 'service_role') return false
  try {
    const r = await fetch(URL_SB + '/auth/v1/admin/users?page=1&per_page=1', { headers: { apikey: t, Authorization: 'Bearer ' + t } })
    await r.body?.cancel()
    return r.ok
  } catch { return false }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Solo POST', { status: 405 })
  // Solo el cron (o la duena) con una clave de servicio
  const clave = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  if (!clave || !(await esClaveDeServicio(clave))) return new Response('No autorizado', { status: 401 })
  const cuerpo = await req.json().catch(() => ({}))
  const prueba = cuerpo && cuerpo.prueba === true
  if (!URL_JUEGO) return new Response('Falta el secreto URL_JUEGO', { status: 500 })

  const sb = createClient(URL_SB, clave, { auth: { persistSession: false } })
  const { data, error } = await sb.rpc('rs_resumen_acudientes', { p_guardar: !prueba })
  if (error) return new Response('Error al leer los resúmenes', { status: 500 })
  const filas = (data || []) as Fila[]
  if (prueba) return Response.json({ resumenes: filas.filter(f => f.autorizado).length, invitaciones: filas.filter(f => !f.autorizado).length })

  const smtp = new SMTPClient({ connection: { hostname: Deno.env.get('SMTP_HOST') || 'smtp.gmail.com', port: 465, tls: true,
    auth: { username: Deno.env.get('SMTP_USUARIO')!, password: Deno.env.get('SMTP_CLAVE')! } } })
  let enviados = 0, fallidos = 0
  for (const f of filas) {
    const c = correo(f)
    try {
      await smtp.send({ from: Deno.env.get('SMTP_DESDE') || Deno.env.get('SMTP_USUARIO')!, to: f.correo, subject: c.asunto, content: c.texto, html: c.html })
      enviados++
    } catch (_) { fallidos++ }
  }
  await smtp.close()
  return Response.json({ enviados, fallidos })
})
