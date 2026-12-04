# Revisión exhaustiva del proyecto, 4 de diciembre de 2026

Revisión de todo el repositorio y de la configuración publicada: código, seguridad, base de datos,
pruebas, documentación y archivos. Complementa `REVISION-PREVIA-BANCO.md`, que cubre el contenido
de las preguntas.

## Resumen

| Área | Estado |
|---|---|
| Dependencias (`npm audit`, producción y desarrollo) | 0 vulnerabilidades |
| Secretos en el repositorio (`service_role`, JWT, claves de API, llaves privadas) | Ninguno. Solo hay nombres de variables y guías. |
| Correos en archivos | Solo de ejemplo (`@ejemplo.com`, `tudominio.com`) |
| Batería local (unicidad, bloques, rutas, contraste, seguridad, 18 unitarias, demo, build) | Pasa |
| E2E Playwright (Chromium local) | 39 de 39 pasan (1,6 min), incluidas CSP obligatoria y accesibilidad con axe |
| Enlaces internos de los `.md` | 0 rotos |
| Copias del banco (`public/juego`, `demo-html`, `desktop/app`) | Idénticas |
| Cabeceras de Vercel | HSTS, nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy y CSP obligatoria |
| Avisos de Supabase (seguridad) | 2 avisos conocidos y 1 acción pendiente de la dueña (ver S2 y S3) |
| Avisos de Supabase (rendimiento) | 5 índices sin uso, esperable sin tráfico real |

No hay hallazgos críticos. El único problema grave que estaba en producción (125 claves cruzadas de
Saber Pro) está corregido en la rama `claude/affectionate-mayer-q2tf9p` y llega a producción cuando
se fusione.

## Hallazgos

| # | Severidad | Dónde | Hallazgo | Qué hacer | Quién |
|---|---|---|---|---|---|
| R1 | Alta | `public/juego/banco-rs68.js` en `main` | Producción todavía sirve las 125 claves cruzadas de Saber Pro (ver `REVISION-PREVIA-BANCO.md`). | Fusionar la rama con la corrección (commit `b9913f4`). | Dueña |
| S2 | Media | Supabase, Auth | *Leaked password protection* sigue desactivada (H2). | Authentication > Password security > activar. | Dueña (D4) |
| S3 | Informativa | Supabase, `rs_mi_plan()` y `rs_registrar_puntos()` | El linter avisa que `authenticated` puede ejecutar dos funciones SECURITY DEFINER. Es a propósito: el juego las llama (`PLAN-2026-12-03.md`). `anon` ya no las ejecuta. | Nada. Si se agrega otra función SECURITY DEFINER, revocar `execute` a `public, anon` como en la migración `142000`. | — |
| C1 | Media | `public/preview-mascota.html`, `public/preview-paletas.html` | Dos páginas de bocetos de diseño quedan publicadas en el sitio, sin `noindex` y sin enlace desde la app. | Moverlas fuera de `public/` (por ejemplo a `docs/diseno/`) o agregar `<meta name="robots" content="noindex">`. **Hecho (4-dic):** meta `noindex, nofollow` en ambas y cabecera `X-Robots-Tag` para `/preview-*` en `vercel.json`; lo vigila `tests/seguridad.cjs`. | Claude |
| C2 | Baja | `public/juego/banco-rs68.js`, `CAT.examenes` | Saber Pro y Saber TyT siguen marcados como "Contenido de práctica aún no incluido" y `disponible:false`. El juego lo corrige al cargar (`Reto-Saber.html`, ~línea 682), así que nadie lo ve, pero el dato de origen confunde. | Tarea T5 del prompt. **Hecho (4-dic):** `CAT` trae las áreas de Pro y TyT y los tres exámenes disponibles; el parche del juego solo agrega áreas si faltan. | Claude |
| C3 | Baja | `public/juego/Reto-Saber.html` | 22 asignaciones a `innerHTML` y 151 usos de `esc(`. Revisé las que interpolan datos de usuario: todas pasan por `esc()`. Las líneas 861 y 6336 solo interpolan constantes (`BASE`) o reemplazan texto fijo. | Mantener la regla: todo dato de usuario o de la nube pasa por `esc()`. `tests/seguridad.cjs` ya lo vigila. | — |
| C4 | Baja | `vercel.json` | La CSP permite `'unsafe-inline'` en `script-src`, porque el juego es un HTML con scripts en línea. Es la concesión conocida de M8. | A futuro: mover los scripts a archivos o usar *hashes*. No es urgente. | — |
| C5 | Baja | `vercel.json` | `banco-rs68.js` se sirve como `immutable` por un año, pero su nombre no cambia entre versiones. El service worker sí se actualiza (sube `V`), pero un navegador sin service worker podría quedarse con un banco viejo. | Agregar `?v=<versión>` al cargar el banco en el HTML, o quitar `immutable` y usar `max-age=3600`. **Hecho (4-dic):** el banco se sirve con `max-age=0, must-revalidate` (el navegador revalida con ETag y solo descarga si cambió; el service worker sigue sirviéndolo sin conexión). Se descartó `?v=` porque rompería la caché del service worker y la descarga v25. Lo vigila `tests/seguridad.cjs`. | Claude |
| D1 | Baja | Repositorio | El banco está en tres copias de 1,6 MB (`public/juego`, `demo-html`, `desktop/app`) y `tools/sincronizar-copias.cjs` no las sincroniza: se copian a mano. | Sumar `banco-rs68.js` a `sincronizar-copias.cjs` y a la prueba de copias. **Hecho (4-dic):** `sincronizar-copias.cjs` copia el banco; `v63-bloques` ya verifica que las copias sean idénticas. | Claude |
| D2 | Baja | `demo-html/historial/`, `contenido/` | Archivos históricos grandes (5,3 MB en `demo-html`, 2,4 MB en `contenido`). No afectan al sitio publicado, porque Vercel solo publica `public/`. | Ninguna acción por ahora. | — |
| P1 | Informativa | Supabase, rendimiento | 5 índices sin uso (`auditoria_actor_idx`, `duelos_anfitrion_idx`, `duelos_rival_idx`, `push_suscripciones_usuario_idx`, `tareas_profesor_idx`). Es normal antes del piloto. | Revisar de nuevo con tráfico real; no borrar ahora. | — |

## Qué se revisó y cómo

- **Dependencias:** `npm audit` y `npm audit --omit=dev`.
- **Secretos:** `git grep` de patrones de `service_role`, JWT, claves de AWS, Resend y GitHub, y
  llaves privadas. Los hallazgos son nombres en guías, no valores.
- **Correos:** `git grep` de direcciones; solo aparecen de ejemplo y el `noreply` del autor.
- **Código del juego:** asignaciones a `innerHTML`, `eval` y `new Function` (ninguno).
- **Service worker (`public/sw.js`):** navegación con la red primero, caché versionada (`rscp-v78`),
  borrado de cachés viejas al activar, notificaciones que solo abren rutas del mismo origen.
- **Vercel:** `vercel.json` (redirecciones, cabeceras, caché).
- **Supabase:** 13 migraciones; las funciones SECURITY DEFINER fijan `search_path`, salvo la
  migración `142000`, que solo revoca permisos. `anon` solo puede leer 4 columnas de `demo_control`.
  La función `enviar-push` limita CORS a una lista de orígenes. Además, leí los avisos de
  seguridad y rendimiento del proyecto (solo lectura).
- **Documentación:** enlaces relativos de todos los `.md` versionados.
- **Pruebas:** la batería completa y la E2E con el Chromium local.

## Qué queda fuera

- **Lighthouse móvil:** queda en la tarea T9 del prompt (`PROMPT-TAREAS-PENDIENTES.md`), junto con
  `docs/piloto/LISTO-PARA-PILOTO.md`.
- **Inspección de la consola de producción por violaciones de CSP:** es de la dueña (D6).
- **Revisión pedagógica de las preguntas:** depende de los docentes (P09).
