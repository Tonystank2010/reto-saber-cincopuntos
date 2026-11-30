// Edge Function (v68, ampliada en v71): envia notificaciones push Web Push
// a los suscriptores de un usuario de Reto Saber, usando web-push (npm en Deno).
//
// Requisitos (una sola vez):
//   1. Genera el par de claves VAPID:   npx web-push generate-vapid-keys
//   2. Guarda los secretos de la funcion:
//        supabase secrets set VAPID_PUBLICA="..." VAPID_PRIVADA="..." VAPID_ASUNTO="mailto:tu@correo.com"
//   3. Pon la clave PUBLICA en el bloque v68 de public/juego/Reto-Saber.html
//      (constante VAPID_PUB del modulo RS68) para que los usuarios puedan suscribirse.
//   4. Despliega:  supabase functions deploy enviar-push
//
// Tres modos de uso (v71):
//   A) Racha en peligro (solo desde el cron diario, con SERVICE_ROLE):
//        {"tipo":"racha"}
//      La funcion calcula ella misma a quien avisar: usuarios con racha de 1
//      o mas, cuya ultima actividad fue AYER (hoy no han terminado ninguna
//      leccion) y que no tienen protector de racha. A ellos se les avisa
//      antes de perder la racha.
//   B) Nueva tarea (desde la app, con el JWT del profesor):
//        {"tipo":"tarea","titulo":"Repaso de porcentajes"}
//      La funcion verifica que quien llame sea profesor o desarrollador,
//      toma SU grado y
//      avisa a todos los estudiantes de ese grado que tengan push activado.
//   C) Directo (solo con SERVICE_ROLE, retrocompatible con v68):
//        {"usuario":"<uuid>","titulo":"...","cuerpo":"...","url":"..."}

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const VAPID_PUBLICA = Deno.env.get('VAPID_PUBLICA')!
const VAPID_PRIVADA = Deno.env.get('VAPID_PRIVADA')!
const VAPID_ASUNTO = Deno.env.get('VAPID_ASUNTO') || 'mailto:admin@example.com'
const SUPA_URL = Deno.env.get('SUPABASE_URL')!
const SUPA_SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const LIMITE = 500 // techo de envios por invocacion (seguridad)

// CORS (v71.1): solo el navegador del profesor llama a esta funcion (modo tarea).
// Lista de origenes permitidos; peticiones de otros origenes se rechazan.
const ORIGENES = [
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

async function enviarAUsuario(
  usuario: string,
  titulo: string,
  cuerpo: string,
  url: string
): Promise<{ enviados: number; caducadas: string[] }> {
  const { data: subs, error } = await admin
    .from('push_suscripciones')
    .select('endpoint,claves')
    .eq('usuario', usuario)
  if (error || !subs || subs.length === 0) return { enviados: 0, caducadas: [] }

  const carga = JSON.stringify({ titulo, cuerpo, url: url || '/juego/Reto-Saber.html' })
  let enviados = 0
  const caducadas: string[] = []
  await Promise.all(subs.map(async (s: { endpoint: string; claves: { p256dh: string; auth: string } }) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: s.claves },
        carga,
        { TTL: 86400 }
      )
      enviados++
    } catch (e: any) {
      // 404/410: la suscripcion ya no existe en el navegador del usuario
      if (e && (e.statusCode === 404 || e.statusCode === 410)) caducadas.push(s.endpoint)
    }
  }))

  for (const ep of caducadas) await admin.from('push_suscripciones').delete().eq('endpoint', ep)
  return { enviados, caducadas }
}

async function enviarATodos(
  uids: string[],
  titulo: string,
  cuerpo: string,
  url?: string
): Promise<{ enviados: number; usuarios: number }> {
  const unicos = [...new Set(uids)].slice(0, LIMITE)
  let enviados = 0
  for (const uid of unicos) {
    const r = await enviarAUsuario(uid, titulo, cuerpo, url || '/juego/Reto-Saber.html')
    enviados += r.enviados
  }
  return { enviados, usuarios: unicos.length }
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
  if (auth === SUPA_SERVICE_ROLE) {
    if (tipo === 'racha') {
      // day() del cliente = dias desde epoch UTC; ayer = hoy - 1.
      // En peligro: racha >= 1, ultima actividad ayer (hoy nada) y sin protector.
      const ayer = String(Math.floor(Date.now() / 864e5) - 1)
      const { data: prog, error } = await admin
        .from('progreso')
        .select('id')
        .filter('datos->>streak', 'gte', '1')
        .filter('datos->>last', 'eq', ayer)
        .or('datos->>pr.is.null,datos->>pr.eq.0')
      if (error) return new Response('Error leyendo progreso: ' + error.message, { status: 500, headers: cab })
      const ids = (prog || []).map((p: { id: string }) => p.id)
      if (!ids.length) return Response.json({ tipo: 'racha', usuarios: 0, enviados: 0 }, { headers: cab })

      // Solo quienes tengan suscripcion push activa
      const { data: subs } = await admin
        .from('push_suscripciones')
        .select('usuario')
        .in('usuario', ids)
      const uids = [...new Set((subs || []).map((s: { usuario: string }) => s.usuario))]
      if (!uids.length) return Response.json({ tipo: 'racha', usuarios: 0, enviados: 0 }, { headers: cab })

      const res = await enviarATodos(
        uids,
        'Tu racha esta en peligro',
        'Ayer estudiaste, pero hoy aun no completas ninguna leccion. Juega ahora para conservar tu racha.'
      )
      return Response.json({ tipo: 'racha', ...res }, { headers: cab })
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
