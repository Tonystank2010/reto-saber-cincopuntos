# Supabase — configuración rápida

1. Crea un proyecto en [supabase.com](https://supabase.com) (región cerca de tus usuarios).
2. Abre **SQL Editor** y ejecuta primero `esquema-inicial.sql` (propuesta general, opcional).
3. Ejecuta después `progreso.sql`: crea `perfiles` y `progreso` con RLS (cada usuario solo accede a sus datos).
4. En **Authentication → Providers** deja activo el acceso con correo/contraseña.
5. Copia la URL y la clave **anon** de **Settings → API** a tus variables de entorno
   (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) en Vercel (y en `.env` para desarrollo).
   Nunca uses la clave `service_role` en el navegador.

## Edge Function `enviar-push`

Código en `supabase/functions/enviar-push/index.ts`. Envía notificaciones push Web Push a los
suscriptores registrados en la tabla `push_suscripciones` usando `web-push` y claves VAPID.
El juego (`public/juego/Reto-Saber.html`, módulo RS68) es quien registra las suscripciones con la
clave pública; esta función solo envía.

### Secretos que necesita

Se configuran una sola vez (no guardes sus valores en el repo):

```bash
npx web-push generate-vapid-keys
supabase secrets set VAPID_PUBLICA="..." VAPID_PRIVADA="..." VAPID_ASUNTO="mailto:tu@correo.com"
```

- `VAPID_PUBLICA`: clave pública VAPID; su valor también va en la constante `VAPID_PUB` del bloque
  v68 del juego para que los navegadores puedan suscribirse.
- `VAPID_PRIVADA`: clave privada VAPID; solo en los secretos de la función.
- `VAPID_ASUNTO`: contacto tipo `mailto:` o URL del operador.

Después de cambiar secretos, redeplegar: `supabase functions deploy enviar-push`.

### Modos de uso y autorización

El modo lo decide el campo `tipo` del cuerpo y el token `Authorization: Bearer` recibido:

| Modo | Cuerpo | Quién puede llamar | A quién avisa |
|---|---|---|---|
| A) Recordatorios del día | `{"tipo":"recordatorio","franja":"manana"\|"tarde"\|"racha"}` (y `{"tipo":"racha"}`, alias de la franja racha) | Solo `SERVICE_ROLE` (jobs `rs-push-manana` 9:15, `rs-push-tarde` 15:40 y `rs-racha-diaria` 17:30, hora de Colombia) | Lo deciden las reglas de `reglas.js`: nadie que ya estudió hoy, menos avisos cuanto más tiempo sin entrar, ninguno tras 30 días; la franja racha solo si la racha se pierde hoy y no hay protector; quien eligió "Solo si mi racha está en peligro" solo recibe esa |
| B) Nueva tarea | `{"tipo":"tarea","titulo":"..."}` | Solo JWT válido de perfil con `rol=profesor` o `plan=desarrollador` | Solo estudiantes de **su propio grado**; excluye profesores, admins y a sí mismo |
| C) Directo | `{"usuario":"<uuid>","titulo":"...","cuerpo":"...","url":"..."}` | Solo `SERVICE_ROLE` | Un único usuario indicado (retrocompatible v68) |

Comprobado en el código del repo: los modos A y C exigen que el bearer coincida exactamente con
`SUPABASE_SERVICE_ROLE_KEY`; el modo B valida el JWT con `auth.getUser`, impide `tipo` distinto de
`tarea` para usuarios, exige rol docente/desarrollador en `perfiles` y toma el grado del perfil del
llamante (nunca del cuerpo de la petición), con techo de 500 envíos por invocación.

### Cómo probarla a mano

Con la función desplegada (`supabase functions deploy enviar-push`) y `PROJECT_URL`/`SERVICE_ROLE`
en variables locales (no en el repo):

```bash
# Modo A (cron): recordatorio de la mañana
curl -X POST "$PROJECT_URL/functions/v1/enviar-push" \
  -H "Authorization: Bearer $SERVICE_ROLE" \
  -H 'Content-Type: application/json' \
  -d '{"tipo":"recordatorio","franja":"manana"}'

# Modo B (tarea): JWT de un profesor en $JWT_PROFESOR
curl -X POST "$PROJECT_URL/functions/v1/enviar-push" \
  -H "Authorization: Bearer $JWT_PROFESOR" \
  -H "apikey: $ANON_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"tipo":"tarea","titulo":"Repaso de porcentajes"}'

# Modo C (directo): envío a un usuario concreto
curl -X POST "$PROJECT_URL/functions/v1/enviar-push" \
  -H "Authorization: Bearer $SERVICE_ROLE" \
  -H 'Content-Type: application/json' \
  -d '{"usuario":"<uuid>","titulo":"Hola","cuerpo":"Prueba"}'
```

Resultados esperados: `401` sin Authorization, `403` con JWT de estudiante o `tipo` no permitido,
`400` con JWT de profesor sin grado, y `{"enviados":N,...}` si hay suscripciones activas.
Prueba extremo a extremo: suscribir un navegador desde el juego (módulo RS68), ejecutar el modo C
con ese usuario y verificar que llega la notificación.

### Checks ausentes o por revisar (según el código del repo)

- La comparación del bearer contra el service role es de igualdad exacta de cadenas (no
tiempo-constante): riesgo teórico bajo, revisable si se endurece el endpoint.
- No hay límite de frecuencia por profesor en el modo B (solo el techo global de 500 por llamada).
- La versión desplegada (v6, activa desde la noche del 2 de diciembre de 2026 según el plan de ese
día; incluye `reglas.js` y el origen `reto-5aber.vercel.app`) debe contrastarse con este código con
evidencia de la dueña: `supabase functions list` / descarga del artefacto desplegado.
- Revisión de semana 2 (plan `PLAN-SEMANAS-2026-12.md`), atendida en el código (rama de la semana 2,
pendiente de fusionar y desplegar por la dueña): reintentos acotados (solo 429/5xx, máximo 1 reintento,
con Retry-After y tope de 30 s) y borrado de suscripciones vencidas (404/410) con el conteo `borradas`
en las respuestas.

