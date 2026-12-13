// Edge Function (v68, ampliada en v71; v72 limpia suscripciones muertas):
// envia notificaciones push Web Push
// a los suscriptores de un usuario de Reto 5aber, usando web-push (npm en Deno).
//
// Requisitos (una sola vez):
//   1. Genera el par de claves VAPID:   npx web-push generate-vapid-keys
//   2. Guarda los secretos de la funcion:
//        supabase secrets set VAPID_PUBLICA="..." VAPID_PRIVADA="..." VAPID_ASUNTO="mailto:tu@correo.com"
//   3. Pon la clave PUBLICA en el bloque v68 de public/juego/Reto-Saber.html
//      (constante VAPID_PUB del modulo RS68) para que los usuarios puedan suscribirse.
//   4. Despliega:  supabase functions deploy enviar-push
//
// Modos de uso:
//   A) Recordatorios del dia (v98, solo desde el cron, con SERVICE_ROLE):
//        {"tipo":"recordatorio","franja":"manana"|"media"|"almuerzo"|"tarde"|"racha"}
//      ({"tipo":"racha"} sigue funcionando y equivale a la franja "racha").
//      Reglas para no hostigar (ver reglasFranja):
//        - maximo un aviso por franja y cinco al dia (ver FRANJAS en reglas.js);
//        - nadie recibe avisos si ya estudio hoy;
//        - preferencia del usuario "Solo racha" (u.pf = 'pocas'): solo la franja racha;
//        - quien lleva dias sin entrar recibe cada vez menos (cada 2 dias, semanal,
//          cada dos semanas) y a los 30 dias se deja de avisar;
//        - las franjas caen entre las 9:15 a. m. y las 5:30 p. m. de Colombia.
//      Los datos del usuario se leen de progreso.datos.users[datos.cur]
//      (streak, last, pr, pf), que es como los guarda el juego.
//   B) Nueva tarea (desde la app, con el JWT del profesor):
//        {"tipo":"tarea","titulo":"Repaso de porcentajes"}
//      La funcion verifica que quien llame sea profesor o desarrollador,
//      toma SU grado y
//      avisa a todos los estudiantes de ese grado que tengan push activado.
//   C) Directo (solo con SERVICE_ROLE, retrocompatible con v68):
//        {"usuario":"<uuid>","titulo":"...","cuerpo":"...","url":"..."}

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'
import webpush from 'npm:web-push@3.6.7'
import { FRANJAS, reglasFranja, mensaje, endpointPermitido, avisosLigaDeFilas, semanaDe } from './reglas.js'
type PerfilPush = { uid: string; streak: number; last: number; pr: number; pf: string }

const VAPID_PUBLICA = Deno.env.get('VAPID_PUBLICA')!
const VAPID_PRIVADA = Deno.env.get('VAPID_PRIVADA')!
const VAPID_ASUNTO = Deno.env.get('VAPID_ASUNTO') || 'mailto:admin@example.com'
const SUPA_URL = Deno.env.get('SUPABASE_URL')!
const SUPA_SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const LIMITE = 500 // techo de envios por invocacion (seguridad)
// v72: politica de reintentos acotada. Solo se reintenta (maximo 1 vez)
// cuando el servicio de push responde 429 (saturado) o 5xx, esperando
// Retry-After con tope de 30 s. Ningun otro error se reintenta; 404/410
// significan suscripcion muerta y se borra.
const MAX_REINTENTOS = 1
const ESPERA_MAX_MS = 30_000

// CORS (v71.1): solo el navegador del profesor llama a esta funcion (modo tarea).
// Lista de origenes permitidos; peticiones de otros origenes se rechazan.
const ORIGENES = [
  'https://reto-5aber.vercel.app',
  'https://reto-saber-cincopuntos.vercel.app',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
]

function cors(req: Request): Record<string, string> {
  const origen = req.headers.get('Origin') || ''
  const cab: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info'
  }
  if (origen && ORIGENES.includes(origen)) cab['Access-Control-Allow-Origin'] = origen
  return cab
}

webpush.setVapidDetails(VAPID_ASUNTO, VAPID_PUBLICA, VAPID_PRIVADA)

const admin = createClient(SUPA_URL, SUPA_SERVICE_ROLE)

// Un intento de envio con a lo sumo MAX_REINTENTOS reintentos, y solo
// para errores transitorios (429/5xx). Devuelve 'ok', 'caducada'
// (404/410) o 'error' (sin reintentar mas).
async function enviarConReintentos(
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  carga: string
): Promise<'ok' | 'caducada' | 'error'> {
  for (let intento = 0; intento <= MAX_REINTENTOS; intento++) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        carga,
        { TTL: 86400 }
      )
      return 'ok'
    } catch (e: any) {
      const estado = e && e.statusCode
      // 404/410: la suscripcion ya no existe en el navegador del usuario
      if (estado === 404 || estado === 410) return 'caducada'
      // Solo errores transitorios se reintentan, y solo si queda cupo
      const transitorio = estado === 429 || (estado >= 500 && estado < 600)
      if (!transitorio || intento === MAX_REINTENTOS) return 'error'
      const retryAfter = Number(e.headers && (e.headers.get ? e.headers.get('retry-after') : e.headers['retry-after'])) || 0
      const espera = Math.min(retryAfter * 1000, ESPERA_MAX_MS)
      if (espera > 0) await new Promise(r => setTimeout(r, espera))
    }
  }
  return 'error'
}

async function enviarAUsuario(
  usuario: string,
  titulo: string,
  cuerpo: string,
  url: string
): Promise<{ enviados: number; caducadas: string[]; borradas: number }> {
  const { data: subs, error } = await admin
    .from('push_suscripciones')
    .select('endpoint,claves')
    .eq('usuario', usuario)
  if (error || !subs || subs.length === 0) return { enviados: 0, caducadas: [], borradas: 0 }

  const carga = JSON.stringify({ titulo, cuerpo, url: url || '/juego/Reto-Saber.html' })
  let enviados = 0
  const caducadas: string[] = []
  await Promise.all(subs.map(async (s: { endpoint: string; claves: { p256dh: string; auth: string } }) => {
    if (!endpointPermitido(s.endpoint)) return // A10: nunca pedir a una direccion desconocida
    const r = await enviarConReintentos({ endpoint: s.endpoint, keys: s.claves }, carga)
    if (r === 'ok') enviados++
    else if (r === 'caducada') caducadas.push(s.endpoint)
  }))

  // Borrar suscripciones muertas (404/410) y reportar cuantas se quitaron
  for (const ep of caducadas) await admin.from('push_suscripciones').delete().eq('endpoint', ep)
  return { enviados, caducadas, borradas: caducadas.length }
}

async function enviarATodos(
  uids: string[],
  titulo: string,
  cuerpo: string,
  url?: string
): Promise<{ enviados: number; usuarios: number; borradas: number }> {
  const unicos = [...new Set(uids)].slice(0, LIMITE)
  let enviados = 0, borradas = 0
  for (const uid of unicos) {
    const r = await enviarAUsuario(uid, titulo, cuerpo, url || '/juego/Reto-Saber.html')
    enviados += r.enviados
    borradas += r.borradas
  }
  return { enviados, usuarios: unicos.length, borradas }
}

// ---------- v98: recordatorios del dia sin hostigar ----------

// Usuarios con suscripcion push y su progreso (el juego guarda todo en datos.users[datos.cur])
async function candidatos(): Promise<PerfilPush[]> {
  const { data: subs, error } = await admin.from('push_suscripciones').select('usuario')
  if (error) throw error
  const uids = [...new Set((subs || []).map((s: { usuario: string }) => s.usuario))].slice(0, LIMITE)
  if (!uids.length) return []
  const { data: prog, error: e2 } = await admin.from('progreso').select('user_id,datos').in('user_id', uids)
  if (e2) throw e2
  return (prog || []).map((p: { user_id: string; datos: any }) => {
    const d = p.datos || {}
    const u = (d.users && d.cur && d.users[d.cur]) || {}
    return { uid: p.user_id, streak: Number(u.streak) || 0, last: Number(u.last) || 0, pr: Number(u.pr) || 0, pf: String(u.pf || 'normal') }
  })
}


// ---------- 13-dic (M12 del tablero): aviso especial de la liga, fines de semana ----------
// El cron llama los sabados y domingos a las 15:00 de Colombia (20:00 UTC) con
// {"tipo":"recordatorio","franja":"liga"} via rs_push_franja (migracion
// 20261213100000). Lee la misma base que rs_liga (progreso, usuarios no
// baneados, semana en curso), agrupa por liga y delega en avisosLiga (reglas.js).
// Solo llega a quien tiene suscripcion push activa y preferencia "Normal";
// no cuenta en los cinco avisos del dia.
async function avisosDeLigaDelFinDeSemana(cab: Record<string, string>): Promise<Response> {
  const semana = semanaDe(Date.now())
  const { data: subs, error } = await admin.from('push_suscripciones').select('usuario')
  if (error) return new Response('Error leyendo suscripciones: ' + (error.message || error), { status: 500, headers: cab })
  const conPush = new Set((subs || []).map((s: { usuario: string }) => s.usuario))
  const { data: prog, error: e2 } = await admin.from('progreso').select('user_id,datos').limit(LIMITE)
  if (e2) return new Response('Error leyendo progreso: ' + (e2.message || e2), { status: 500, headers: cab })
  const filasTodas = prog || []
  const uids = filasTodas.map((p: { user_id: string }) => p.user_id)
  let baneado = new Set<string>()
  if (uids.length) {
    const { data: perfiles, error: e3 } = await admin.from('perfiles').select('id,baneado').in('id', uids)
    if (e3) return new Response('Error leyendo perfiles: ' + (e3.message || e3), { status: 500, headers: cab })
    baneado = new Set((perfiles || []).filter((p: { baneado: boolean }) => p.baneado).map((p: { id: string }) => p.id))
  }
  const filas = filasTodas.map((p: { user_id: string; datos: any }) => {
    const d = p.datos || {}
    const u = (d.users && d.cur && d.users[d.cur]) || {}
    return {
      uid: p.user_id,
      liga: Number(u.liga) || 0,
      wk: Number(u.wk) || 0,
      wxp: Number(u.wxp) || 0,
      pf: String(u.pf || 'normal'),
      baneado: baneado.has(p.user_id),
      conPush: conPush.has(p.user_id)
    }
  })
  const avisos = avisosLigaDeFilas(filas, semana).slice(0, LIMITE)
  let enviados = 0, borradas = 0
  for (const a of avisos) {
    const r = await enviarAUsuario(a.uid, a.titulo, a.cuerpo, '/juego/Reto-Saber.html')
    enviados += r.enviados
    borradas += r.borradas
  }
  const grupos = new Set(filas.filter(f => f.wk === semana).map(f => String(f.liga))).size
  return Response.json({ tipo: 'liga', semana, grupos, avisos: avisos.length, enviados, borradas }, { headers: cab })
}

// 4-dic: el cron manda la clave service_role guardada en el Vault (rs_service_role).
// Desde el 3-dic la variable SUPABASE_SERVICE_ROLE_KEY de la funcion ya no coincide
// con esa clave (los tres envios del 3-dic respondieron 401 "Sesion no valida"),
// aunque la del Vault es la service_role vigente del proyecto. Ahora una clave se
// acepta como de servicio si es igual a la variable, a una de SUPABASE_SECRET_KEYS,
// o si la API de administracion de Auth la acepta (solo una clave de servicio
// valida del proyecto obtiene 200 ahi). Las sesiones de usuario no pasan esa prueba.
function rolDeJwt(t: string): string {
  try {
    const p = t.split('.')[1]
    if (!p) return ''
    const j = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((p.length + 3) % 4)))
    return String(j.role || '')
  } catch { return '' }
}
async function esClaveDeServicio(t: string): Promise<boolean> {
  if (t === SUPA_SERVICE_ROLE) return true
  try {
    const extra = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
    if (Object.values(extra).includes(t)) return true
  } catch { /* sin claves nuevas */ }
  if (!t.startsWith('sb_secret_') && rolDeJwt(t) !== 'service_role') return false
  try {
    const r = await fetch(SUPA_URL + '/auth/v1/admin/users?page=1&per_page=1', {
      headers: { apikey: t, Authorization: 'Bearer ' + t }
    })
    await r.body?.cancel()
    return r.ok
  } catch { return false }
}

Deno.serve(async req => {
  const cab = cors(req)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab })
  if (req.method !== 'POST') return new Response('Solo POST', { status: 405, headers: cab })
  const body = await req.json().catch(() => ({}))
  const tipo = String(body.tipo || '')
  const auth = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  if (!auth) return new Response('Falta Authorization', { status: 401, headers: cab })

  // El navegador solo puede llamar desde un origen permitido (modo tarea).
  const origen = req.headers.get('Origin') || ''
  if (origen && !ORIGENES.includes(origen)) {
    return new Response('Origen no permitido', { status: 403, headers: cab })
  }

  // --- Modo confiable: SERVICE_ROLE (cron diario o envio directo) ---
  if (await esClaveDeServicio(auth)) {
    if (tipo === 'racha' || tipo === 'recordatorio') {
      const franja = tipo === 'racha' ? 'racha' : String(body.franja || '')
      // M12: la liga es un aviso especial aparte, no una franja del dia.
      if (franja === 'liga') return await avisosDeLigaDelFinDeSemana(cab)
      if (!FRANJAS.includes(franja)) return new Response('Franja no valida', { status: 400, headers: cab })
      let perfiles: PerfilPush[]
      try { perfiles = await candidatos() } catch (e: any) {
        return new Response('Error leyendo progreso: ' + (e && e.message || e), { status: 500, headers: cab })
      }
      const hoy = Math.floor(Date.now() / 864e5) // mismo dia (UTC) que usa el juego
      let enviados = 0, usuarios = 0, borradas = 0
      for (const p of perfiles) {
        if (!reglasFranja(franja, p, hoy)) continue
        const m = mensaje(franja, p, hoy)
        const r = await enviarAUsuario(p.uid, m[0], m[1], '/juego/Reto-Saber.html')
        usuarios++; enviados += r.enviados; borradas += r.borradas
      }
      return Response.json({ tipo: 'recordatorio', franja, candidatos: perfiles.length, usuarios, enviados, borradas }, { headers: cab })
    }
    if (body.usuario && body.titulo) {
      const r = await enviarAUsuario(String(body.usuario), String(body.titulo), String(body.cuerpo || ''), body.url)
      return Response.json(r, { headers: cab })
    }
    return new Response('Faltan usuario o titulo', { status: 400, headers: cab })
  }

  // --- Modo usuario autenticado: por ahora solo 'tarea' (profesor) ---
  const { data: gu, error: eGu } = await admin.auth.getUser(auth)
  const uid = gu?.user?.id
  if (eGu || !uid) return new Response('Sesion no valida', { status: 401, headers: cab })
  if (tipo !== 'tarea') return new Response('Tipo no permitido para usuarios', { status: 403, headers: cab })

  const { data: per } = await admin
    .from('perfiles')
    .select('rol,plan,grado')
    .eq('id', uid)
    .maybeSingle()
  if (!per || (per.rol !== 'profesor' && per.plan !== 'desarrollador')) return new Response('Solo un profesor o desarrollador puede avisar tareas', { status: 403, headers: cab })
  const grado = String(per.grado || '')
  if (!grado) return new Response('El profesor no tiene grado asignado', { status: 400, headers: cab })

  const titulo = String(body.titulo || 'Nueva tarea').slice(0, 120)
  // Solo estudiantes del grado (v71.1: excluye profesores y admins del mismo grado)
  const { data: est } = await admin
    .from('perfiles')
    .select('id')
    .eq('grado', grado)
    .eq('rol', 'estudiante')
  const uids = (est || []).map((e: { id: string }) => e.id).filter((i: string) => i !== uid)
  if (!uids.length) return Response.json({ tipo: 'tarea', usuarios: 0, enviados: 0 }, { headers: cab })

  const res = await enviarATodos(
    uids,
    'Nueva tarea de tu profesor',
    titulo,
    '/juego/Reto-Saber.html'
  )
  return Response.json({ tipo: 'tarea', ...res }, { headers: cab })
})
