const SUPABASE_URL = "https://ifvfqjveresbgrupfqae.supabase.co"
const SUPABASE_ANON_KEY = "sb_publishable_gl6cOdnj_uAPIe0JYvrFfw_m3DQVX23"
const solicitudes = new Map()
const LIMITE_POR_MINUTO = 8

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Método no permitido.' })
  }

  const authorization = req.headers.authorization || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token) return res.status(401).json({ error: 'Inicia sesión para usar el asistente.' })

  try {
    const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
    })
    if (!authResponse.ok) return res.status(401).json({ error: 'Tu sesión venció. Inicia sesión de nuevo.' })
    const user = await authResponse.json()

    const ahora = Date.now()
    const prev = solicitudes.get(user.id) || { inicio: ahora, total: 0 }
    if (ahora - prev.inicio >= 60_000) { prev.inicio = ahora; prev.total = 0 }
    if (prev.total >= LIMITE_POR_MINUTO) {
      return res.status(429).json({ error: 'Alcanzaste el límite temporal. Intenta de nuevo en un minuto.' })
    }
    prev.total++
    solicitudes.set(user.id, prev)

    const body = req.body || {}
    const pregunta = typeof body.pregunta === 'string' ? body.pregunta.trim() : ''
    const opciones = Array.isArray(body.opciones)
      ? body.opciones.filter(x => typeof x === 'string').slice(0, 4).map(x => x.slice(0, 500))
      : []
    const correcta = typeof body.correcta === 'string' ? body.correcta.slice(0, 500) : ''
    const explicacion = typeof body.explicacion === 'string' ? body.explicacion.slice(0, 2000) : ''
    const elegida = typeof body.elegida === 'string' ? body.elegida.slice(0, 500) : ''
    if (!pregunta || pregunta.length > 4000) {
      return res.status(400).json({ error: 'La pregunta debe tener entre 1 y 4000 caracteres.' })
    }

    const apiKey = process.env.OPENROUTER_API_KEY
    if (!apiKey) return res.status(503).json({ error: 'El asistente no está configurado en el servidor.' })

    const prompt = [
      'Pregunta del juego:', pregunta,
      opciones.length ? `Opciones: ${opciones.join(' | ')}` : '',
      correcta ? `Respuesta correcta: ${correcta}` : '',
      elegida ? `Respuesta elegida por el estudiante: ${elegida}` : '',
      explicacion ? `Explicación del juego: ${explicacion}` : '',
      'Explica en español, con claridad y brevedad, por qué la respuesta correcta es adecuada y qué idea clave conviene recordar. No reveles razonamiento privado paso a paso.',
    ].filter(Boolean).join('\n')

    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://reto-saber-cincopuntos.vercel.app',
        'X-Title': 'Reto 5aber',
      },
      body: JSON.stringify({
        model: 'nvidia/nemotron-3-ultra-550b-a55b',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 450,
        temperature: 0.3,
      }),
    })
    const result = await upstream.json().catch(() => ({}))
    if (!upstream.ok) {
      return res.status(502).json({ error: 'OpenRouter no pudo responder. Intenta de nuevo.' })
    }
    const respuesta = result.choices?.[0]?.message?.content
    if (typeof respuesta !== 'string' || !respuesta.trim()) {
      return res.status(502).json({ error: 'OpenRouter devolvió una respuesta vacía.' })
    }
    return res.status(200).json({ respuesta: respuesta.trim() })
  } catch (_) {
    return res.status(502).json({ error: 'No se pudo conectar con el asistente. Intenta de nuevo.' })
  }
}
