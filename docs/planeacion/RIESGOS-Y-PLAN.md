# Riesgos de RETO 5ABER y plan de acción

Preparado el 4 de diciembre de 2026. Imagina qué podría salir mal (legal, seguridad, operación,
contenido, dinero y reputación) y qué hacer antes de que pase. Lo legal es una orientación para
preparar la revisión con un abogado y un contador: no reemplaza esa revisión.

Escala: **probabilidad** (baja, media, alta) e **impacto** (bajo, medio, alto, grave).

---

## 1. Escenarios de riesgo

### A. Legales y de datos personales

| # | Escenario | Prob. | Impacto | Qué lo causa hoy |
|---|---|---|---|---|
| A1 | Un acudiente reclama ante la SIC porque su hijo menor creó una cuenta sin su autorización | Media | Grave | El registro solo pide marcar una casilla ("tengo 18 o permiso de mi acudiente"); no hay verificación del acudiente |
| A2 | Queja de habeas data: alguien pide sus datos o su borrado y nadie responde a tiempo (10 días hábiles las consultas, 15 los reclamos) | Alta | Alto | No hay correo oficial atendido por una persona (`[Incluir correo oficial]`) |
| A3 | La SIC pregunta por la transferencia internacional de datos | Media | Alto | Supabase y Vercel guardan datos fuera de Colombia; la política debe decirlo y pedir la autorización |
| A4 | Se cobra sin factura electrónica, sin IVA bien liquidado o sin RUT con la actividad correcta | Alta (al cobrar) | Alto | Aún no hay razón social, NIT ni proveedor de facturación |
| A5 | Un comprador pide el retracto (5 días hábiles en ventas a distancia) o la reversión del pago y no hay proceso | Media | Medio | Los términos mencionan el retracto, pero no hay procedimiento |
| A6 | El Icfes objeta el uso de sus cuadernillos o de los nombres "Saber 11" y "Saber Pro" | Baja | Alto | Uso de material liberado como referente; nombres de las pruebas en la publicidad |
| A7 | Otra empresa registra "RETO 5ABER" o un nombre parecido ante la SIC | Media | Alto | La marca no está registrada |
| A8 | Recordatorios o correos promocionales fuera del horario permitido o sin autorización | Media | Medio | Ley 2300 de 2023 (horarios y canales para contactar consumidores) |
| A9 | Contenido de terceros (imágenes, textos de lectura, audios) usado sin licencia | Media | Medio | Banco con textos de lectura de distintas fuentes |
| A10 | Un docente usa el panel para ver datos que no le corresponden | Baja | Alto | Roles nuevos; las políticas RLS deben seguir probándose |
| A11 | El plan gratis de Vercel (Hobby) no permite uso comercial | Alta (al cobrar) | Medio | Al cobrar, el sitio debe pasar a Vercel Pro u otro hosting comercial |

### B. Seguridad

| # | Escenario | Prob. | Impacto | Qué lo causa hoy |
|---|---|---|---|---|
| B1 | Alguien crea cuentas en masa con correos falsos (bots) y llena el cupo de 50 | Media | Alto | Sin confirmación de correo ni captcha |
| B2 | Robo de cuenta por contraseña débil o repetida | Media | Medio | Mínimo de 6 caracteres (subido a 8 con letra y número en el registro v100); contraseñas filtradas solo en el plan Pro de Supabase |
| B3 | Se filtra una clave de servicio (service_role) en el repositorio o en el chat | Baja | Grave | Muchos agentes tocando el repositorio |
| B4 | Inyección de código (XSS) por el nombre de usuario o el título de una tarea | Baja | Alto | Hay pruebas XSS; cada pantalla nueva debe seguir escapando |
| B5 | Un estudiante manipula su puntaje o la Liga desde la consola del navegador | Alta | Medio | El progreso vive en el dispositivo y se sube a la nube; la Liga confía en lo que llega |
| B6 | Abuso de la función de avisos (spam de notificaciones) | Baja | Medio | `enviar-push` solo acepta la clave de servicio o profesores con grupo |
| B7 | Un agente de IA sube código que borra datos o rompe la RLS | Media | Grave | Revisiones de Claude y reglas de zonas; el CI de GitHub hoy no corre por falta de minutos |
| B8 | Phishing: alguien copia la página de entrada para robar contraseñas de estudiantes | Baja | Alto | Sin dominio propio, `vercel.app` es fácil de imitar |

### C. Operación y continuidad

| # | Escenario | Prob. | Impacto | Qué lo causa hoy |
|---|---|---|---|---|
| C1 | Supabase pausa el proyecto gratis tras 7 días sin actividad y el juego pierde la nube | Media | Alto | Plan Free |
| C2 | Se llega al cupo de 50 cuentas en pleno piloto | Alta | Alto | Límite autoimpuesto para no pasar del plan gratis |
| C3 | Se pierde la base de datos y no hay copia probada | Baja | Grave | El procedimiento existe (`supabase/BACKUP.md`) pero no se ha probado una restauración |
| C4 | El CI no corre (minutos de GitHub agotados) y entra un error a producción | Alta (hasta enero) | Medio | Plan gratis; ya se recortó el consumo (PR 163) |
| C5 | Los avisos dejan de llegar y nadie se entera | Ocurrió el 3-dic | Medio | Los envíos devolvían 401; no hay alerta cuando el envío falla |
| C6 | La única persona que administra (la dueña) no está disponible | Media | Alto | Accesos y claves en una sola persona |
| C7 | Un cambio del navegador o del celular rompe el progreso local | Baja | Alto | El juego guarda primero en el dispositivo |
| C8 | Los correos de verificación no llegan (spam, límite diario) | Alta sin SMTP propio | Alto | El servidor de correo de Supabase solo envía al equipo |

### D. Contenido y pedagogía

| # | Escenario | Prob. | Impacto |
|---|---|---|---|
| D1 | Una pregunta con la respuesta marcada mal se viraliza en redes ("la app enseña mal") | Media | Alto |
| D2 | Preguntas con sesgos (región, género, estrato) o lenguaje ofensivo | Baja | Alto |
| D3 | Un estudiante o colegio dice que la app le "prometió" un puntaje | Media | Alto |
| D4 | El contenido queda desactualizado si el Icfes cambia la estructura de la prueba | Media | Medio |

### E. Comunidad y menores de edad

| # | Escenario | Prob. | Impacto |
|---|---|---|---|
| E1 | Nombres de usuario ofensivos o con datos personales visibles en la Liga | Alta | Medio |
| E2 | Matoneo por los resultados de la Liga o de los duelos | Media | Alto |
| E3 | Un adulto intenta contactar a menores a través del juego | Baja (no hay chat) | Grave |
| E4 | Uso excesivo o ansiedad por las rachas y las vidas | Media | Medio |

### F. Dinero y negocio

| # | Escenario | Prob. | Impacto |
|---|---|---|---|
| F1 | Los costos crecen (Supabase Pro, Vercel Pro, correo, dominio) antes que los ingresos | Alta | Medio |
| F2 | Contracargos o fraude con tarjetas al vender planes | Media | Medio |
| F3 | Un colegio no paga la licencia o pide reembolso a mitad de año | Media | Medio |
| F4 | Dependencia de un solo proveedor (Supabase) para todo | Media | Alto |

---

## 2. Plan de acción

### Esta semana (urgente)

| Acción | Riesgos | Quién | Hecho cuando |
|---|---|---|---|
| Desplegar la corrección de `enviar-push` (PR 163) | C5 | Claude, con el OK de la dueña | Un envío programado responde 200 |
| Registro con ayudas, contraseña de 8 con letra y número, sugerencia de correo | B1, B2 | Claude | Hecho en el módulo v100 |
| SMTP propio (Resend) y confirmación de correo en Supabase | B1, C8 | Dueña (guía en `supabase/plantillas-correo/README.md`) | Llega el correo "Confirma tu correo" |
| Crear un correo oficial atendido por una persona y publicarlo en términos y privacidad | A2 | Dueña | El correo aparece en `/legal/` |
| Probar una restauración del backup | C3 | Dueña | Se restauró en un proyecto de prueba |
| Activar un aviso cuando un envío de avisos falla (job que revisa `net._http_response`) | C5 | Mistral (SQL local) y dueña (aplica) | Llega un issue o correo cuando hay 4xx o 5xx |

### Este mes

| Acción | Riesgos | Quién |
|---|---|---|
| Autorización del acudiente por correo para menores de 18: el menor escribe el correo del acudiente, el acudiente recibe un enlace y acepta; sin eso, la cuenta queda solo en el dispositivo | A1 | Mistral (tabla y función), Claude (pantalla), dueña (texto legal) |
| Política de datos: transferencia internacional (Supabase, Vercel), finalidades de la sección 8 de los términos, canal y plazos de respuesta | A2, A3 | Claude (borrador), abogado (revisión) |
| Lista de palabras no permitidas en nombres de usuario y botón "reportar nombre" en la Liga | E1, E2 | Claude y Mistral |
| Validar en el servidor los puntos de la Liga (máximo de XP por día y por lección) | B5 | Mistral |
| Revisión docente de las preguntas con un botón "reportar pregunta" en cada respuesta | D1, D2 | Dueña y docentes; Claude (botón) |
| Mensaje fijo en el juego, la landing y la publicidad: "no garantiza puntajes" | D3 | Claude |
| Búsqueda de antecedentes y solicitud de registro de la marca RETO 5ABER ante la SIC | A7 | Dueña |
| Dar un segundo administrador con acceso a Supabase, Vercel y GitHub (o guardar los accesos en un gestor compartido) | C6 | Dueña |
| Captcha invisible (Cloudflare Turnstile) en el registro de la nube | B1 | Claude y Mistral |
| Mantener vivo Supabase gratis con una consulta programada diaria (ya existe `rs-purga`) y revisar que corra | C1 | Claude (supervisión) |

### Antes de cobrar (requisitos)

| Acción | Riesgos |
|---|---|
| RUT y razón social con la actividad económica correcta; NIT en los términos | A4 |
| Proveedor de facturación electrónica (DIAN) y asesoría de un contador sobre IVA | A4 |
| Pasarela de pagos colombiana (Wompi, Mercado Pago, ePayco o PayU): nunca guardar datos de tarjetas | F2 |
| Procedimiento de retracto (5 días hábiles) y de reversión del pago, con formulario | A5 |
| Vercel Pro (uso comercial) y Supabase Pro (sin pausas, backups diarios, contraseñas filtradas) | A11, C1, C3, B2 |
| Contrato de licencia para colegios (cupos, vigencia, datos, soporte) | F3, A10 |
| Revisión jurídica completa de términos, privacidad y consentimiento | Todos los A |

### En tres meses

| Acción | Riesgos |
|---|---|
| Dominio propio (`reto5aber.co` o similar) con correo del dominio | B8, C8 |
| Panel para el acudiente con el progreso del menor y botón de borrar datos | A1, A2 |
| Límite sano de uso: aviso tras 60 minutos seguidos y modo "racha protegida" sin castigo | E4 |
| Plan de salida de Supabase documentado (exportación completa de datos y esquema) | F4 |
| Revisión anual del contenido contra la estructura vigente del Icfes | D4 |
| Simulacro de incidente: filtración de una clave (rotación de claves y aviso a usuarios en 72 horas) | B3 |

---

## 3. Qué hacer si pasa (respuesta rápida)

- **Filtración de una clave:** rotar la clave en Supabase (Settings → API Keys), actualizar el Vault
  y la variable de la función, revisar logs y, si hubo acceso a datos personales, avisar a los
  afectados y a la SIC.
- **Pregunta con error viral:** corregirla el mismo día, responder públicamente con el cambio y
  agradecer el reporte.
- **Queja de un acudiente:** responder las consultas en máximo 10 días hábiles y los reclamos en
  máximo 15 días hábiles (plazos de la Ley 1581, prorrogables con aviso), borrar los datos del menor si lo pide y guardar constancia.
- **Caída de la nube:** el juego sigue funcionando en el dispositivo; avisar en la portada y
  revisar el estado de Supabase y Vercel.
