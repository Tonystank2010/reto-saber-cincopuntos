// Edge Function (v68): envia notificaciones push Web Push a los suscriptores
// de un usuario de Reto Saber, usando la libreria web-push (npm en Deno).
//
// Requisitos (una sola vez):
//   1. Genera el par de claves VAPID:   npx web-push generate-vapid-keys
//   2. Guarda los secretos de la funcion:
//        supabase secrets set VAPID_PUBLICA="..." VAPID_PRIVADA="..." VAPID_ASUNTO="mailto:tu@correo.com"
//   3. Pon la clave PUBLICA en el bloque v68 de public/juego/Reto-Saber.html
//      (constante VAPID_PUB del modulo RS68) para que los usuarios puedan suscribirse.
//   4. Despliega:  supabase functions deploy enviar-push
//
// Uso:  POST https://TUPROYECTO.supabase.co/functions/v1/enviar-push
//       Authorization: Bearer <SERVICE_ROLE_KEY>   (la funcion es privada)
//       {"usuario":"<uuid>","titulo":"Tu racha esta en peligro",
//        "cuerpo":"Juega hoy para conservarla.","url":"/juego/Reto-Saber.html"}

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const VAPID_PUBLICA = Deno.env.get('VAPID_PUBLICA')!
const VAPID_PRIVADA = Deno.env.get('VAPID_PRIVADA')!
const VAPID_ASUNTO = Deno.env.get('VAPID_ASUNTO') || 'mailto:admin@example.com'
const SUPA_URL = Deno.env.get('SUPABASE_URL')!
const SUPA_SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

webpush.setVapidDetails(VAPID_ASUNTO, VAPID_PUBLICA, VAPID_PRIVADA)

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('Solo POST', { status: 405 })
  const { usuario, titulo, cuerpo, url } = await req.json().catch(() => ({}))
  if (!usuario || !titulo) return new Response('Faltan usuario o titulo', { status: 400 })

  const admin = createClient(SUPA_URL, SUPA_SERVICE_ROLE)
  const { data: subs, error } = await admin
    .from('push_suscripciones')
    .select('endpoint,claves')
    .eq('usuario', usuario)
  if (error) return new Response('Error leyendo suscripciones: ' + error.message, { status: 500 })
  if (!subs || subs.length === 0) return Response.json({ enviados: 0, caducadas: 0 })

  const carga = JSON.stringify({
    titulo,
    cuerpo: cuerpo || 'Tienes novedades en tu camino.',
    url: url || '/juego/Reto-Saber.html'
  })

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
  return Response.json({ enviados, caducadas: caducadas.length })
})
