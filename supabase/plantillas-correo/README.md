# Correos de verificación (Supabase Auth)

El juego (módulo v100 de `public/juego/Reto-Saber.html`) ya está listo para:

- **Confirmar el correo al crear la cuenta en la nube.** Mientras no se confirme, la persona puede
  jugar en el dispositivo; un aviso en la app permite reenviar el correo (máximo uno por minuto).
- **Recuperar la contraseña** ("¿Olvidaste tu contraseña?" en la pantalla de Entrar). El enlace
  vuelve al juego, que pide la contraseña nueva y la cambia en la nube y en el dispositivo.
- Los mensajes nunca dicen si un correo tiene cuenta o no.

Para que los correos lleguen, la dueña debe hacer esto en el panel de Supabase (no requiere SQL):

## 1. Enviar correos con un servidor propio (obligatorio)

El servidor de correo incluido en Supabase **solo envía a los miembros del equipo del proyecto** y
muy pocos correos por hora. Para estudiantes reales hace falta un SMTP propio. Opción gratuita:
**Resend** (3.000 correos al mes, 100 al día).

1. Crear la cuenta en resend.com y verificar el dominio de envío (cuando exista el dominio propio;
   mientras tanto se puede usar el dominio de prueba de Resend solo para probar).
2. En Resend, crear una API key de envío.
3. Supabase → **Authentication → Emails → SMTP Settings** → Enable custom SMTP:
   host `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña = la API key,
   remitente `RETO 5ABER <no-responder@TU-DOMINIO>`.
   La clave se escribe solo en ese formulario: nunca en el repositorio ni en el chat.

## 2. Activar la confirmación de correo

Supabase → **Authentication → Sign In / Providers → Email** → activar **Confirm email**.
Dejar el vencimiento del enlace en 24 horas (o el valor por defecto).

## 3. Pegar las plantillas en español

Supabase → **Authentication → Emails → Templates**:

| Plantilla de Supabase | Asunto | Archivo |
|---|---|---|
| Confirm signup | Confirma tu correo en RETO 5ABER | `confirmar-registro.html` |
| Reset password | Crea tu contraseña nueva de RETO 5ABER | `recuperar-contrasena.html` |
| Change email address | Confirma tu nuevo correo de RETO 5ABER | `cambiar-correo.html` |

## 4. Direcciones de regreso

Supabase → **Authentication → URL Configuration** → en *Redirect URLs* debe estar
`https://reto-5aber.vercel.app/**` (ya se agregó el 2 de diciembre). Si se usa otro dominio,
agregarlo también.

## 5. Probar

1. Crear una cuenta nueva con un correo propio: debe llegar "Confirma tu correo" y, al abrir el
   enlace, el juego queda conectado a la nube (Perfil → Progreso → "Conectado a la nube").
2. En Entrar, escribir el correo y pulsar "¿Olvidaste tu contraseña?": debe llegar el enlace, y al
   abrirlo el juego pide la contraseña nueva.

Mientras los pasos 1 y 2 no estén hechos, el juego sigue funcionando como hoy: las cuentas se crean
sin confirmación y el botón de recuperar contraseña solo funcionará con los correos del equipo.

## Pendiente (necesita backend nuevo)

- Correo al acudiente para autorizar a un menor de edad (doble aceptación). Ver
  `docs/planeacion/RIESGOS-Y-PLAN.md`.
