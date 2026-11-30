# Plan de acción para agentes (Mistral Vibe + GitHub Copilot)

Fecha del diagnóstico: 2026-11-30 · Base: `main` en `0b22901` (PR 69).
Este archivo es la fuente de tareas para los dos agentes. Cada tarea tiene ID,
agente, rama, archivos y criterio de "hecho". Marcar `[x]` al cerrar y enlazar el PR.

## 1. Estado actual (diagnóstico)

### GitHub
- CI en `main` en verde: `CI`, `App React · compilación`, `Verificar banco`, `Pages`.
- Sin PRs ni issues abiertos.
- Pruebas E2E: solo 2 casos (`tests/e2e/app.spec.js`): landing y lección con atajos.
  Nada cubre nube, ligas, duelos, planes ni modo offline.
- `docs/planeacion/TAREAS.md` y `DECISIONES.md` están desactualizados (último registro 2026-11-21,
  hablan de `web/index.html`, que ya no existe).

### Supabase (proyecto `Reto-saber-cincopuntos`, Postgres 17, ACTIVE_HEALTHY)
Existe en la base:
- Tablas `perfiles`, `progreso`, `tareas`, `auditoria`, `push_suscripciones`, `duelos`, todas con RLS.
- Funciones `rs_cupo_usuarios`, `handle_new_user`, `rs_baneado`, `rs_mi_rol`, `rs_mi_grado`,
  `rs_es_admin`, `rs_profesor_de`, `rs_guardia_perfiles`, `rs_guardia_puntos` y sus triggers.
- Columna `plan` con su `check` (basico/educativo/pro/premium/desarrollador): la sección 19 ya se aplicó.
- Edge Function `enviar-push` desplegada (v1, verify_jwt).
- Historial de migraciones registrado: solo 3 (endurecimiento de permisos del 2026-11-30). El resto
  se aplicó a mano desde el SQL Editor, así que la base **no se puede reproducir desde el repo**.

**Falta en la base aunque `schema.sql` o el juego lo esperan:**

| Falta | Origen | Efecto hoy |
|---|---|---|
| Vista `liga_publica` | `supabase/ligas.sql` (`supabase/README.md` dice que `schema.sql` la incluye, pero no está) | `Reto-Saber.html` línea ~3310 la consulta; las ligas reales fallan en silencio y caen a bots |
| `pg_cron`, `pg_net` + `rs_push_racha()` + job `rs-racha-diaria` | `schema.sql` sección 15 | No se envía el aviso diario de racha |
| `rs_purgar()` + job `rs-purga` | sección 16 | No se cumple la retención de 180 días de la política de privacidad (riesgo legal) |
| `rs_mi_plan()`, `rs_tope_desarrollador()` + trigger | sección 17 | El cliente usa el respaldo v83.3; no hay tope duro en la base para el plan desarrollador |
| Secreto de Vault `rs_service_role` | sección 15 | Requisito de `rs_push_racha` |
| Edge Function `puntos-validar` | `supabase/functions/puntos-validar` | No desplegada (opcional) |
| Migración v84 `rs_ops_puntos` / `rs_registrar_puntos` | `supabase/migraciones/v84-puntos-servidor.sql` | Marcada como "NO aplicada, pendiente de decisión" |

**Avisos del linter de Supabase:**
- Seguridad: 5 funciones `SECURITY DEFINER` ejecutables por `authenticated` vía `/rest/v1/rpc/`
  (`rs_baneado`, `rs_es_admin`, `rs_mi_grado`, `rs_mi_rol`, `rs_profesor_de`).
  `rs_baneado(p_uid)` permite saber si **otro** usuario está baneado.
- Seguridad: protección contra contraseñas filtradas desactivada (Auth).
- Rendimiento: 17 políticas RLS usan `auth.uid()` sin `(select auth.uid())`.
- Rendimiento: 6 casos de varias políticas permisivas en la misma acción (`perfiles`, `progreso`).
- Rendimiento: 5 claves foráneas sin índice (`auditoria.actor`, `duelos.anfitrion`, `duelos.rival`,
  `push_suscripciones.usuario`, `tareas.profesor`).

### Vercel
- No se pudo revisar: la conexión no tiene acceso al equipo `reto-saber` (hay que autorizarla).
- Por configuración (`vercel.json`): sitio estático, `buildCommand: "true"`, salida `public/`, sin
  funciones serverless. No hay rutas `/api`. Falta revisar en el panel: último deploy de producción,
  dominio, variables de entorno y cabecera `Content-Security-Policy` (no existe en `vercel.json`).

## 2. Reglas de trabajo

| Criterio | Mistral | Copilot |
|---|---|---|
| Ramas | `feat/db-*`, `feat/backend-*` | `feat/ui-*`, `feat/tests-*`, `docs/*` |
| Zonas | `supabase/**`, `vercel.json`, refactors que cruzan capas | `public/juego/**` (cambios puntuales), `tests/**`, `docs/**`, `README.md` |
| Modelo | Large 4 para SQL, RLS y seguridad; GLM-5.3 Flash para lo simple | Automático (plan Free) |

1. **Nadie aplica SQL en producción.** Mistral escribe la migración en `supabase/migrations/`; la
   persona dueña la revisa, hace backup (Database > Backups) y la aplica.
2. Toda migración es idempotente (`if not exists`, `create or replace`, `drop ... if exists`) y trae
   al final un bloque `-- VERIFICACION` con consultas de comprobación.
3. Nunca escribir la `service_role` ni claves VAPID en archivos. Solo nombres de variables.
4. Un PR por tarea. Copilot redacta descripción y resumen de todos los PRs (también los de Mistral).
5. Si `public/juego/Reto-Saber.html` cambia, correr `node tools/sincronizar-copias.cjs` (copias de
   `desktop/` y `demo-html/`). Subir `CACHE_NAME` en `public/sw.js` solo si cambian assets que el
   service worker sirve cache-first; las navegaciones ya son network-first, así que el HTML del
   juego no exige bump.
6. Antes de abrir PR: `node tests/v21-unicidad.cjs && node tests/v63-bloques.cjs && node tests/github-pages-paths.cjs && node tools/contraste.cjs && npm run build`.
7. Cualquier cambio en el juego canónico (de cualquier agente) pasa por la regla 5 y la batería
   completa de la regla 6: el riesgo no es el tamaño del cambio sino desincronizar las copias.
6. Antes de abrir PR: `node tests/v21-unicidad.cjs && node tests/v63-bloques.cjs && node tests/github-pages-paths.cjs && node tools/contraste.cjs && npm run build`.

## 3. Tareas

Orden sugerido: Fase 0 → Fase 1 → Fase 2 → Fase 3. Dentro de cada fase, Mistral y Copilot pueden ir en paralelo.

### Fase 0 · Acciones de la persona dueña (manuales, 15 min)
- [ ] **H1.** Autorizar el acceso de la conexión de Vercel al equipo `reto-saber` y revisar en el panel:
  último deploy de producción en `Ready`, dominio y que Production apunte a `main`.
- [ ] **H2.** Supabase > Authentication > Password security: activar *Leaked password protection*.
- [ ] **H3.** Hacer backup manual antes de aplicar cualquier migración de la Fase 1.
- [ ] **H4.** Decidir si la liga es pública para `anon` o solo para usuarios con sesión (afecta M2).
- [ ] **H5.** Decidir si se activa la puntuación server-side v84 (afecta M6).

### Fase 1 · Base de datos (Mistral, Large 4) — rama `feat/db-sincronizar`

- [ ] **M1. Versionar la base actual.** Crear `supabase/migrations/` (formato CLI
  `AAAAMMDDHHMMSS_nombre.sql`) con una migración base que reproduzca exactamente lo que hoy existe
  en producción (tablas, funciones, triggers, políticas de la sección 1 a la 14 y la 19). Las 3
  migraciones ya registradas en el proyecto deben quedar reflejadas.
  *Hecho:* en una base vacía (`supabase db reset` local o rama de Supabase) se obtiene el mismo
  esquema que producción. Actualizar `supabase/README.md`.
- [ ] **M2. Vista de ligas segura.** Migración que cree `liga_publica` **sin saltarse la RLS de más**:
  usar una función `security definer` en un esquema no expuesto (o una vista con
  `security_invoker = on` más una política de solo lectura de columnas mínimas) que devuelva
  solo `nombre, liga, wk, wxp, xp, ok, tot`, **sin `user_id`** y con `limit`. Conceder a `anon`
  solo si H4 lo aprueba. Corregir `supabase/README.md` (hoy dice que `schema.sql` incluye la
  vista; en realidad vive solo en `ligas.sql`; el README principal ya lo dice bien).
  *Hecho:* `sb.from('liga_publica').select('nombre,liga,wk,wxp,xp,ok,tot')` devuelve filas con sesión
  y el linter no marca `security_definer_view`.
- [ ] **M3. Secciones 15, 16 y 17 pendientes.** Una migración por sección:
  - 15: `create extension pg_cron` y `pg_net` (esquema `extensions`), `rs_push_racha()`, job `rs-racha-diaria`.
    La clave se lee del Vault `rs_service_role`; documentar el paso manual de crearla.
  - 16: `rs_purgar()` y job `rs-purga` (cumple la retención de 180 días).
  - 17: `rs_mi_plan()`, `rs_tope_desarrollador()` y su trigger. El correo autorizado debe leerse de una
    tabla de configuración privada o del Vault, no quedar escrito en el SQL del repo.
  *Hecho:* pasan las consultas de verificación del final de `schema.sql` (`select * from cron.job`
  lista los 2 jobs, `select public.rs_mi_plan()` devuelve `basico`).
- [ ] **M4. Endurecer funciones helper.** Mover `rs_baneado`, `rs_es_admin`, `rs_mi_grado`, `rs_mi_rol`,
  `rs_profesor_de` a un esquema `privado` no expuesto por PostgREST (`grant usage` a `authenticated`,
  `revoke execute from public, anon`) y recrear las políticas que las usan. Si el juego llama alguna
  por RPC, dejar un wrapper mínimo en `public` que solo responda sobre `auth.uid()`.
  `rs_baneado(p_uid)` no debe aceptar el id de otra persona desde la API.
  Nota verificada: el juego no llama ninguna helper por RPC (cero llamadas `rpc()` en
  `Reto-Saber.html`, solo lectura directa de tablas), así que no se necesitan wrappers en `public`;
  solo recrear las políticas que referencian las funciones movidas.
  *Hecho:* el linter de seguridad no reporta `authenticated_security_definer_function_executable`.
- [ ] **M5. Rendimiento de RLS.** Reescribir las 17 políticas con `(select auth.uid())`, unificar las
  políticas permisivas duplicadas de `perfiles` y `progreso` (una política por acción con `or`) y
  crear los 5 índices de claves foráneas.
  *Hecho:* el linter de rendimiento queda sin `auth_rls_initplan`, `multiple_permissive_policies`
  ni `unindexed_foreign_keys`. Probar con un estudiante, un profesor y un baneado que los permisos
  no cambiaron (ver T3).

### Fase 2 · Backend y despliegue (Mistral)

- [ ] **M6. Puntos del lado del servidor** (solo si H5 = sí). Large 4. Rama `feat/backend-puntos`.
  Aplicar `v84-puntos-servidor.sql` como migración, cambiar en `Reto-Saber.html` la subida de puntos
  a `rpc('rs_registrar_puntos', {p_op, p_delta})` con un `op` por lección, y retirar
  `functions/puntos-validar` (queda redundante). Si H5 = no, mover la función y la migración a
  `supabase/propuestas/` para que no parezcan pendientes.
- [ ] **M7. Edge Function `enviar-push`.** GLM Flash. Comparar el código del repo con la versión
  desplegada (v1); documentar en `supabase/LEEME.md` los secretos que necesita (`VAPID_PUBLICA`,
  `VAPID_PRIVADA`, `VAPID_ASUNTO`) y cómo probarla a mano. Confirmar que valida que quien la llama
  es el cron (service role) y no cualquier usuario autenticado.
- [ ] **M8. Cabeceras de seguridad en Vercel.** Large 4. Rama `feat/backend-csp`. Agregar
  `Content-Security-Policy` a `vercel.json` compatible con el juego (scripts inline, `vendor/supabase.js`,
  conexiones a `*.supabase.co`) y replicarla en `tools/servidor-e2e.cjs`. Empezar en modo
  `Content-Security-Policy-Report-Only` un deploy de preview y revisar la consola antes de activarla.

### Fase 3 · Frontend, pruebas y documentación (Copilot) — ramas `feat/tests-*`, `docs/*`

- [ ] **C1. README.** Corregir la tabla "Scripts SQL por variante" según M1 a M3 (la vista de ligas,
  nueva carpeta `supabase/migrations/`), y dejar claro qué está aplicado en producción y qué no.
- [ ] **C2. TAREAS.md y DECISIONES.md.** Pasar a "Hecho" lo ya entregado (v27 a v85, despliegue
  en Vercel y Pages) y registrar las decisiones H4 y H5 cuando la persona dueña las tome.
- [ ] **C3. Prueba E2E de ligas sin nube.** En `tests/e2e/`, verificar que sin Supabase la pantalla
  de ligas carga con bots y no muestra errores en consola.
- [ ] **C4. Prueba E2E de modo offline.** Cargar el juego, poner `context.setOffline(true)`, recargar y
  comprobar que el service worker sirve el juego.
- [ ] **C5. Prueba E2E de guardado local.** Completar una lección, recargar y verificar que el XP persiste
  en `localStorage`.
- [ ] **C6. UI de ligas con error de red.** Si `liga_publica` falla, mostrar un aviso discreto
  ("Liga sin conexión, mostrando práctica") en lugar de fallar en silencio. Cambio pequeño en el
  bloque `(d) personas reales de la nube` de `Reto-Saber.html`.
- [ ] **C7. Descripciones de PR.** Redactar la descripción de cada PR de Mistral con: qué cambia,
  SQL a revisar, pasos manuales y cómo revertir.

### Pruebas de base de datos (Mistral redacta, la persona dueña ejecuta)
- [ ] **T3.** `supabase/tests/rls.sql` con pgTAP: un estudiante no lee el progreso de otro, un profesor
  solo ve su grado, un baneado no lee nada, nadie se sube su propio `plan` ni más de +500 puntos.
  Correr antes y después de M4 y M5.

## 4. Prompts listos para copiar

**Mistral (M1 a M5):**
> Lee `docs/planeacion/PLAN-ACCION-AGENTES.md` y haz la tarea M1 en la rama `feat/db-sincronizar`.
> El estado real de producción está en la sección 1 del plan. Solo crea archivos en
> `supabase/migrations/` y actualiza `supabase/README.md`. No ejecutes nada contra producción. Cada
> migración debe ser idempotente y terminar con un bloque `-- VERIFICACION`. Al terminar, lista los
> objetos creados y cualquier diferencia que encuentres entre `schema.sql` y el estado real.

**Copilot Chat (C3 a C5):**
> Usando `tests/e2e/app.spec.js` como modelo y `tools/servidor-e2e.cjs` como servidor, agrega la
> prueba C4 del archivo `docs/planeacion/PLAN-ACCION-AGENTES.md`. Un solo archivo, sin tocar el juego.

## 5. Riesgos
- M3 y M4 cambian permisos en producción: hacer backup (H3) y aplicar fuera del horario de uso.
- M8 (CSP) puede romper el juego si bloquea scripts inline: empezar en modo solo reporte.
- El cupo de 50 usuarios (`rs_cupo_usuarios`) sigue activo; hay 7 perfiles registrados.
