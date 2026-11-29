// Edge Function opcional (v63): validacion server-side de puntos.
// Complementa el guardian de puntos del schema.sql (seccion 13): si la
// despliegas, puedes apuntar la subida de puntos del cliente a esta funcion
// en lugar del upsert directo. Sin desplegarla, el trigger ya limita la
// inflacion a +500 por actualizacion.
//
// Despliegue (requiere Supabase CLI):
//   supabase functions deploy puntos-validar --project-ref <ref>
// Uso desde el cliente:
//   sb.functions.invoke('puntos-validar', { body: { puntos: 1234 } })
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const MAX_DELTA = 500
const MAX_TOTAL = 1_000_000

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Método no permitido', { status: 405 })
  }
  const auth = req.headers.get('Authorization') ?? ''
  const token = auth.replace(/^Bearer\s+/i, '')
  if (!token) return new Response('No autenticado', { status: 401 })

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const { data: userData, error: userErr } = await admin.auth.getUser(token)
  if (userErr || !userData?.user) return new Response('No autenticado', { status: 401 })
  const uid = userData.user.id

  const body = await req.json().catch(() => null)
  const puntos = Number(body?.puntos)
  if (!Number.isFinite(puntos) || puntos < 0 || puntos > MAX_TOTAL) {
    return new Response('Puntos inválidos', { status: 400 })
  }

  const { data: perf } = await admin
    .from('perfiles')
    .select('puntos,rol,baneado')
    .eq('id', uid)
    .maybeSingle()

  if (!perf || perf.baneado) return new Response('Sin perfil válido', { status: 403 })
  if (perf.rol !== 'estudiante') return new Response('Solo estudiantes', { status: 403 })

  const actual = perf.puntos ?? 0
  const nuevo = Math.min(puntos, actual + MAX_DELTA)

  const { error: updErr } = await admin
    .from('perfiles')
    .update({ puntos: nuevo })
    .eq('id', uid)
  if (updErr) return new Response('No se pudo actualizar', { status: 500 })

  return Response.json({ puntos: nuevo })
})
