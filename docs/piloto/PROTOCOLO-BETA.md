# Protocolo de la beta (P05)

> Borrador para que la dueña lo revise y lo complete antes de invitar a nadie, pedido el
> 10 de diciembre de 2026. Lo que está entre `[POR DEFINIR: ...]` lo decide solo la dueña.
> No es asesoría legal: el consentimiento y los términos deben leerlos una persona con
> conocimiento jurídico antes del piloto (fase L del plan).

## 1. Qué es la beta

Una prueba pequeña de Reto 5aber con un grupo reducido antes de abrirlo a más gente. El
grupo practica con la app real (Vercel), en Saber 11, y sus respuestas ayudan a decidir si
se pasa a la Fase 1 con las tres señales de `docs/piloto/SENALES.md`. En la beta **no se
cobra nada y no se muestran precios** (P06/P08: los planes pagos siguen fuera de alcance).

## 2. Quién participa

- **15 estudiantes de Saber 11** (decisión de la dueña, 10-dic; P03 y P04).
- `[POR DEFINIR: institución o canal por donde se invita]`.
- Si participa un menor de edad, se requiere la autorización del acudiente (sección 4).

## 3. Invitación

La dueña envía la invitación con los borradores ya preparados; no se escriben mensajes
nuevos con datos de personas:

- A docentes: `docs/piloto/INVITACION-DOCENTES.md` (para los dos docentes revisores, P09).
- A estudiantes: `docs/piloto/GUIA-ESTUDIANTES.md` (cómo instalar la app en el celular,
  entrar, y qué es la app: práctica, no es del Icfes ni oficial).
- **Duración: 3 días seguidos** (decisión de la dueña, 10-dic).
  `[POR DEFINIR: fecha de inicio]`; la de cierre es dos días después.
- Con 3 días, la señal de regreso (`SENALES.md`) tiene dos oportunidades por persona
  (día 1 a 2 y día 2 a 3). El umbral del 40 % equivale a **al menos 6 de los 15**
  volviendo al día siguiente alguna vez. Conviene empezar un lunes, martes o miércoles
  para que los 3 días caigan entre semana.

## 4. Consentimiento

- **Mayores de edad:** al crear su cuenta aceptan los términos y la política de privacidad
  publicados en la app (`public/legal/`).
- **Menores de edad:** el acudiente firma antes el borrador de autorización
  `docs/piloto/CONSENTIMIENTO-ACUDIENTES.md` (el dueño de ese documento lo completa con los
  campos entre corchetes). Sin autorización firmada, el menor no participa.
- `[POR DEFINIR: cómo se entrega y guarda la autorización firmada, fuera de la base de
  datos del juego]`.
- `[POR DEFINIR: persona con conocimiento jurídico que revisa el consentimiento y los
  términos antes de iniciar]`.

## 5. Qué datos se guardan

Solo lo necesario para que la app funcione (minimización, Ley 1581 de 2012). Según
`supabase/schema.sql` y el baseline `20261130130000_base_produccion.sql`:

| Dato | Dónde | Para qué |
|---|---|---|
| Cuenta: correo y contraseña cifrada (la maneja Supabase Auth, nunca en claro) | `auth.users` | Iniciar sesión |
| Nombre visible, rol (estudiante/profesor), grado, puntos y plan | `public.perfiles` | Juego, liga y permisos |
| Avance del juego (lecciones, XP, racha) como los guarda el juego | `public.progreso` | Restaurar el progreso en otro dispositivo |
| Identificador de operación de puntos, usuario y fecha | `public.rs_ops_puntos` | Que los puntos sean confiables y las señales del piloto (solo conteos) |
| Dirección del servicio de notificaciones y sus claves, **solo si la persona activa los avisos** | `public.push_suscripciones` | Enviar recordatorios |
| Quién cambió un rol, plan o baneo y cuándo | `public.auditoria` | Control de la dueña (no guarda datos de estudiantes) |
| Duelos: código, participantes y respuestas | `public.duelos` | Jugar duelos |

**Lo que NO se guarda:** calificaciones escolares, documentos de identidad, datos de pago
(no hay cobros), ubicación, ni el detalle de cada respuesta por pregunta en el servidor.

## 6. Cuánto tiempo se guardan los datos

- **Purga automática, ya activa** (`rs_purgar`, todos los días 5:30 a. m. UTC, migración
  `20261130132000_seccion16_purga.sql`): borra los duelos terminados con más de 30 días y
  la auditoría con más de 180 días.
- **Perfiles, progreso, operaciones y suscripciones de avisos:** se conservan mientras la
  cuenta exista. Al eliminar la cuenta se borran en cascada todos sus datos
  (`perfiles`, `progreso`, `rs_ops_puntos`, `push_suscripciones` y `duelos` referencian la
  cuenta con `on delete cascade`).
- `[POR DEFINIR: si la dueña elimina las cuentas del grupo al cerrar la beta o las deja
  para una fase 2]`.

## 7. Cómo pedir que se borren los datos

1. La persona (o el acudiente de un menor) lo pide a `[POR DEFINIR: correo de contacto de
   la dueña]`.
2. También puede hacerlo por su cuenta desde la app: Perfil → Ajustes → borrar los datos
   guardados en el dispositivo (lo local se borra de inmediato).
3. Para borrar todo en el servidor, la dueña elimina la cuenta desde el panel de Supabase;
   por el borrado en cascada desaparecen perfil, progreso, operaciones, avisos y duelos de
   esa persona. `[POR DEFINIR: plazo máximo para atender la solicitud, sugerido: 5 días
   hábiles]`.
4. Se confirma a la persona que el borrado quedó hecho, sin compartir datos de otras
   cuentas.

## 8. Reglas de trato durante la beta

- Ningún reporte, captura ni tablero de la beta muestra nombres, correos ni ids de
  participantes; solo conteos agregados (ver `docs/piloto/SENALES.md`).
- Las dudas de contenido se registran en la hoja de revisión del banco con el identificador
  de la pregunta (P09), nunca con datos de quien la reportó.
- Si aparece un problema de seguridad o de privacidad, se reporta de inmediato a
  `[POR DEFINIR: canal]` y se pausa lo afectado hasta corregirlo.
- No se prometen fechas de lanzamiento público ni funciones futuras a los participantes.

## 9. Antes de empezar (lista de la dueña)

- [x] Grupo y duración: 15 estudiantes de Saber 11 durante 3 días.
- [ ] `[POR DEFINIR: fecha de inicio y canal de invitación]`.
- [ ] Consentimientos firmados de los menores (y revisión jurídica de los términos).
- [x] Respaldo y restauración probados (H3, 10-dic). Repetir `supabase/respaldos/exportar-datos.sql`
      el día antes de empezar.
- [x] Migraciones `20261205100000` + `20261205120000`, `20261210130000` y `20261210150000`
      aplicadas y verificadas (10-dic).
- [ ] Avisos push desplegados con el filtro de endpoints (si se van a usar en la beta).
- [ ] Contacto de soporte publicado `[POR DEFINIR: correo]`.
