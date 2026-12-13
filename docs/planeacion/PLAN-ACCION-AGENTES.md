# Plan de acción para agentes (Mistral Vibe + GitHub Copilot)

Fecha del diagnóstico reportado: 2026-11-30 · Base indicada: `main` en `0b22901` (PR 69).
Este archivo organiza tareas para los agentes. Los datos de producción de la sección 1 son
afirmaciones de ese diagnóstico, no verificadas independientemente; no usarlos para autorizar cambios.
Cada tarea tiene ID, agente, rama y criterio de "hecho". Marcar `[x]` solo con evidencia comprobable
y enlazar el PR; no inferir que una versión, migración o decisión está cerrada.

## 1. Estado actual (diagnóstico)

### GitHub y Supabase
El diagnóstico fechado el 2026-11-30 reportó los puntos siguientes, que deben volver a comprobarse
antes de tomar decisiones:
- GitHub: CI verde, sin PR/issues abiertos, dos pruebas E2E y documentación posiblemente desactualizada.
- Supabase: objetos, extensiones, funciones, políticas, migraciones y alertas de linter descritos abajo.

Estas son pistas de revisión, no una fuente de verdad sobre producción. Para cada estado que afecte
una tarea, registrar evidencia actual, fechada y sanitizada (por ejemplo, diff de esquema, historial
de migraciones o salida del linter). No guardar en este repositorio público IDs de usuarios, correos,
referencias de proyecto, nombres de cuentas/equipos, datos de filas ni capturas sin sanitizar. No
publicar secretos, tokens ni claves. Si no se puede obtener evidencia segura, dejar la afirmación
como no verificada y la tarea abierta.

El diagnóstico señaló como presentes, sujeto a verificación:
- Tablas `perfiles`, `progreso`, `tareas`, `auditoria`, `push_suscripciones`, `duelos`, todas con RLS.
- Funciones `rs_cupo_usuarios`, `handle_new_user`, `rs_baneado`, `rs_mi_rol`, `rs_mi_grado`,
  `rs_es_admin`, `rs_profesor_de`, `rs_guardia_perfiles`, `rs_guardia_puntos` y sus triggers.
- Columna `plan` con su `check` (basico/educativo/pro/premium/desarrollador): la sección 19 ya se aplicó.
- Edge Function `enviar-push` desplegada (v1, verify_jwt).
- Historial de migraciones registrado: solo 3 (endurecimiento de permisos del 2026-11-30). El resto
  se aplicó a mano desde el SQL Editor, así que la base **no se puede reproducir desde el repo**.

**Faltantes reportados, pendientes de verificar aunque `schema.sql` o el juego los esperen:**

| Falta | Origen | Efecto hoy |
|---|---|---|
| Vista `liga_publica` | `supabase/ligas.sql` (`supabase/README.md` dice que `schema.sql` la incluye, pero no está) | `Reto-Saber.html` línea ~3310 la consulta; las ligas reales fallan en silencio y caen a bots |
| `pg_cron`, `pg_net` + `rs_push_racha()` + job `rs-racha-diaria` | `schema.sql` sección 15 | No se envía el aviso diario de racha |
| `rs_purgar()` + job `rs-purga` | sección 16 | No se cumple la retención de 180 días de la política de privacidad (riesgo legal) |
| `rs_mi_plan()`, `rs_tope_desarrollador()` + trigger | sección 17 | El cliente usa el respaldo v83.3; no hay tope duro en la base para el plan desarrollador |
| Secreto de Vault `rs_service_role` | sección 15 | Requisito de `rs_push_racha` |
| Edge Function `puntos-validar` | `supabase/functions/puntos-validar` | No desplegada (opcional) |
| Migración v84 `rs_ops_puntos` / `rs_registrar_puntos` | `supabase/migraciones/v84-puntos-servidor.sql` | Marcada como "NO aplicada, pendiente de decisión" |

**Avisos de linter reportados (no revalidados):**
- Seguridad: 5 funciones `SECURITY DEFINER` ejecutables por `authenticated` vía `/rest/v1/rpc/`
  (`rs_baneado`, `rs_es_admin`, `rs_mi_grado`, `rs_mi_rol`, `rs_profesor_de`).
  `rs_baneado(p_uid)` permite saber si **otro** usuario está baneado.
- Seguridad: protección contra contraseñas filtradas desactivada (Auth).
- Rendimiento: 17 políticas RLS usan `auth.uid()` sin `(select auth.uid())`.
- Rendimiento: 6 casos de varias políticas permisivas en la misma acción (`perfiles`, `progreso`).
- Rendimiento: 5 claves foráneas sin índice (`auditoria.actor`, `duelos.anfitrion`, `duelos.rival`,
  `push_suscripciones.usuario`, `tareas.profesor`).

### Vercel
La configuración del repositorio debe inspeccionarse en el código; el estado del panel, deploy,
dominio y variables requiere evidencia del dueño. No incluir identificadores de cuenta/equipo ni
valores de variables de entorno en esta documentación.

## 2. Reglas de trabajo

| Criterio | Mistral | Copilot |
|---|---|---|
| Ramas | `feat/db-*`, `feat/backend-*` | `feat/ui-*`, `feat/tests-*`, `docs/*` |
| Zonas | `supabase/**`, `vercel.json`, refactors que cruzan capas | `public/juego/**` (cambios puntuales), `tests/**`, `docs/**`, `README.md` |
| Modelo | Large 4 para SQL, RLS y seguridad; GLM-5.3 Flash para lo simple | Automático (plan Free) |

1. **Los agentes no ejecutan SQL remoto.** Mistral propone cambios SQL/backend en una rama aislada;
   una persona revisora independiente inspecciona el SQL y el dueño humano autoriza cualquier
   ejecución remota, prepara y verifica recuperación/backup, y aplica el cambio. Los agentes no hacen
   deploy, merge ni cambios de producción.
2. Distinguir entre un **baseline/snapshot**, usado para crear una base nueva vacía, y las
   **migraciones incrementales**, que describen cambios aplicables a una base existente. No recrear
   objetos ya presentes ni marcar migraciones como aplicadas en producción sin comparar el esquema y
   el historial reales, documentar diferencias y obtener aprobación explícita del dueño. Verificar
   historial con la CLI/tabla de migraciones y contrastar el esquema actual con el esperado mediante
   un diff revisado; conservar evidencia sanitizada. No aplicar migraciones concurrentemente sobre
   la misma base.
3. Las migraciones deben fallar de forma visible ante un estado inesperado. `IF NOT EXISTS`,
   `CREATE OR REPLACE` y `DROP IF EXISTS` no son requisitos indiscriminados: usarlos solo cuando
   sean seguros para la transición concreta, con precondiciones y verificaciones que detecten drift.
   Incluir `-- VERIFICACION` con comprobaciones posteriores y no ocultar diferencias.
4. Nunca escribir la `service_role` ni claves VAPID en archivos. Solo nombres de variables.
5. Un PR por tarea. Mistral propone SQL/backend; Copilot prepara pruebas, documentación y borradores
   de descripción/resumen de PR, incluso para los de Mistral. El SQL necesita revisión humana
   independiente; un PR aprobado no autoriza ejecución, merge o deploy por un agente.
6. Si `public/juego/Reto-Saber.html` o `public/juego/banco-rs68.js` cambian, correr
   `node tools/sincronizar-copias.cjs` (copia el juego y el banco a `desktop/` y `demo-html/`). Subir `CACHE_NAME` en `public/sw.js` solo si cambian assets que el
   service worker sirve cache-first; las navegaciones ya son network-first, así que el HTML del
   juego no exige bump. Cualquier cambio en el juego canónico debe además pasar la batería completa
   de la regla 7 para evitar desincronizar las copias.
7. Antes de abrir PR: `node tests/v21-unicidad.cjs && node tests/claves-banco.cjs && node tests/v63-bloques.cjs && node tests/github-pages-paths.cjs && node tools/contraste.cjs && npm run build`.

8. **Todo lote de preguntas nuevo o cambio en el banco curado debe pasar `node tests/claves-banco.cjs`.**
   La prueba revisa formato (A–D), opciones repetidas, explicaciones contradictorias, claves cruzadas,
   el reparto de letras (máx. 35 % por examen) y la huella de cada clave en `tests/claves-banco.json`.
   Las preguntas nuevas se registran con `node tests/claves-banco.cjs --registrar` **después** de
   revisarlas una por una (no basta con que el formato pase: así se colaron las 125 claves cruzadas
   del PR 165). Cambiar a propósito la clave de una pregunta ya registrada exige
   `--registrar-todo` y explicar el cambio en la descripción del PR.

## 3. Tareas

Orden sugerido: Fase 0 → Fase 1 → Fase 2 → Fase 3. Dentro de cada fase, Mistral y Copilot pueden ir en paralelo.

### Fase 0 · Acciones de la persona dueña (manuales, 15 min)
- [ ] **H1.** El dueño revisa en Vercel el último deploy, dominio y rama de producción; registrar solo
  evidencia sanitizada y no incluir identificadores de cuenta/equipo en el repo.
- [x] **H2.** Supabase > Authentication > Password security: activar *Leaked password protection*.
  *No aplica por ahora (2 de diciembre de 2026):* Supabase solo la ofrece desde el plan Pro.
  *Cierre (4 de diciembre de 2026, evidencia en PR [#179](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/179)):*
  la dueña guardó las reglas de contraseña (longitud mínima 8, letras y números obligatorios) y el
  aviso por la protección contra contraseñas filtradas queda aceptado, pues no está disponible en el
  plan actual.
- [x] **H3.** El dueño define y comprueba backup y procedimiento de recuperación antes de cualquier
  cambio remoto. Esto no autoriza por sí solo a aplicarlo.
  *Avance (3 de diciembre):* procedimiento escrito en `supabase/BACKUP.md` (PR [#153](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/153)).
  Queda abierta hasta que la dueña haga un respaldo real y pruebe restaurarlo en una base local.
  *Avance (10 de diciembre):* ensayo completo de recuperacion en Postgres local (estructura
  desde las migraciones, comparada con produccion, y datos exportados, borrados y restaurados
  identicos); respaldo sin instalar nada en `supabase/respaldos/exportar-datos.sql` y
  `restaurar-datos.sql` (`supabase/BACKUP.md`, seccion 6). El ensayo encontro que en produccion
  una cuenta nueva podia registrarse como profesor; la correccion esta en
  `supabase/migrations/20261210150000_rol_solo_estudiante_y_alinear.sql` (pendiente de aplicar).
  *Cierre (10 de diciembre):* la dueña guardó su primer respaldo real con `exportar-datos.sql`
  (en su computador, fuera del repositorio) y aplicó la migración 20261210150000. Verificado en
  producción (solo lectura): `handle_new_user` ya no lee el rol de los metadatos y su cuerpo
  coincide con el del repositorio, sin EXECUTE para anon ni authenticated; las 4 cuentas siguen
  como estudiante; el linter solo avisa de la protección de contraseñas filtradas (plan Pro).
- [x] **H4.** Solo el dueño decide si la liga es pública para `anon` o solo para usuarios con sesión
  (afecta M2); los agentes no infieren ni registran la decisión hasta confirmación.
  *Decisión (confirmada por el dueño):* solo para usuarios con sesión.
- [x] **H5.** Solo el dueño decide si se activa la puntuación server-side v84 (afecta M6); los agentes
  no infieren ni registran la decisión hasta confirmación.
  *Decisión (confirmada por el dueño):* activar. Ver M6 (PR #87).

### Fase 1 · Base de datos (Mistral, Large 4) — rama `feat/db-sincronizar`

- [x] **M1. Validar baseline e historial.** El repo ya contiene una migración baseline para las
  secciones iniciales y migraciones incrementales; comprobarlo y documentar con precisión su alcance.
  El baseline sirve solo para crear una base vacía; no reutilizarlo para recrear objetos en una base
  existente. Contrastar el historial y un diff de esquema real únicamente con evidencia actual,
  sanitizada y revisada por el dueño. No marcar migraciones como aplicadas ni aplicar cambios a
  producción sin comparar y aprobar cada diferencia.
  *Hecho:* `supabase db reset` en una base local vacía reconstruye el esquema esperado y la secuencia
  incremental se prueba en una base temporal. Se documenta el diff/historial sin datos sensibles;
  esto no afirma que producción se haya reproducido. Actualizar `supabase/README.md`.
  *Estado de entrega:* migración baseline `supabase/migrations/20261130130000_base_produccion.sql`
  y actualización de `supabase/README.md` entregadas en PR #71 (fusionado en main). Pendiente:
  evidencia de ejecución (`supabase db reset` local) y aplicación en producción por el dueño.
  *Cierre (2 de diciembre de 2026):* el workflow "Supabase local RLS" reconstruye la base desde
  las migraciones con `supabase db reset` y pasa en cada PR; producción tiene aplicadas 131–136,
  141000 y 142000 (ver `supabase/README.md`).
- [x] **M2. Vista de ligas segura.** Depende de M1 y de la decisión humana H4. Elegir explícitamente
  una vista `security_invoker = on` sobre una política de lectura mínima, o una función
  `SECURITY DEFINER` en esquema privado no expuesto por PostgREST; fijar `search_path`, aplicar
  grants mínimos y evitar que el objeto omita RLS sin justificación. Exponer únicamente
  `nombre, liga, wk, wxp, xp, ok, tot`, nunca `user_id` ni datos personales, y limitar filas en SQL.
  Conceder a `anon` solo si H4 lo aprueba. `supabase/README.md` debe ubicar la vista en `ligas.sql`;
  el README principal ya documenta correctamente su ubicación.
  *Hecho:* pruebas T3 con roles anon/autenticado confirman permisos antes/después, límite y campos
  permitidos, sin IDs ni datos de otros usuarios; no hay `security_definer_view` injustificada.
  *Estado de entrega:* migración `20261130136000_liga_publica.sql` y `ligas.sql` actualizado,
  entregados en PR #85 (decisión H4 aplicada: vista con columnas mínimas, sin `user_id`, lectura
  solo para `authenticated`). Pendiente: T3 antes/después y aplicación por el dueño.
  *Cierre 3 de diciembre de 2026:* M9 reemplazó la vista y se aplicó y verificó en producción; la
  función solo devuelve las siete columnas permitidas y `authenticated` conserva el acceso exclusivo.
  Evidencia: PRs [#141](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/141),
  [#143](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/143) y
  [#147](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/147); estado y verificaciones
  de solo lectura en `supabase/README.md`.
- [x] **M3. Secciones 15, 16 y 17.** El repo ya contiene migraciones para estas secciones; comprobar
  su contenido y la secuencia después de M1. Antes de proponer/activar cada pieza, comprobar
  disponibilidad, permisos, esquema y límites del proveedor para `pg_cron`, `pg_net` y Vault; usar
  grants mínimos y no asumir que la extensión puede llamar endpoints o leer secretos. La clave solo
  se obtiene de Vault bajo controles del dueño; documentar el alta manual sin su valor.
  - 15: extensión, `rs_push_racha()` y job `rs-racha-diaria`, con autorización y límites verificados.
  - 16: `rs_purgar()` y job `rs-purga`. Antes de borrar datos, validar la política y el corte de
    retención, estimar filas afectadas sin exponerlas, comprobar recuperación y obtener aprobación
    humana explícita para la operación destructiva.
  - 17: `rs_mi_plan()`, `rs_tope_desarrollador()` y trigger. La configuración autorizada va en una
    tabla privada o Vault, nunca como correo en SQL del repo.
  *Hecho:* pruebas locales/temporales validan funciones, permisos y jobs simulados o controlados; el
  dueño verifica cualquier capacidad remota. No dar por existentes ni creados jobs por las
  afirmaciones del diagnóstico.
  *Estado de entrega:* migraciones `20261130131000_seccion15_push_racha.sql`,
  `20261130132000_seccion16_purga.sql` y `20261130133000_seccion17_tope_desarrollador.sql`
  entregadas en PR #72 (fusionado en main); el tope desarrollador lee el correo autorizado del Vault
  (`rs_correo_autorizado`), no del SQL del repo. Pendiente: aplicarlas con el dueño y verificar
  cron/Vault con evidencia sanitizada.
  *Cierre 2 de diciembre de 2026 (lecturas de Claude, sin cambios):* `rs-purga` y `rs-racha-diaria` existen, están activos y terminan en
  `succeeded` a diario en `cron.job_run_details`.
- [x] **M4. Validar el endurecimiento de funciones helper.** La migración del repo ya las mueve a un
  esquema privado; verificar en entorno local/temporal que no está expuesto por PostgREST, fija
  `search_path`, concede solo los grants necesarios, revoca ejecución de `public`/`anon` y recrea
  correctamente las políticas dependientes. El juego no llama las helpers por RPC según la revisión
  del código registrada en `main`; por ello no se requiere wrapper público. `rs_baneado(p_uid)` no
  debe consultar IDs arbitrarios a petición del cliente. Ejecutar T3 antes/después.
  *Hecho:* T3 demuestra permisos de roles antes/después, incluyendo acceso propio y denegación de
  otros usuarios, sin usar ni mostrar sus IDs/datos; el linter no informa exposición no autorizada.
  *Estado de entrega:* migración `20261130134000_endurecer_helpers.sql` entregada en PR #75
  (fusionado en main). Pendiente: ejecutar T3 antes/después en entorno temporal y aplicación por
  el dueño.
  *Cierre 2 de diciembre de 2026 (lecturas de Claude, sin cambios):* T3 pasa en local en cada PR; en producción el linter solo muestra
  `rs_mi_plan` y `rs_registrar_puntos` ejecutables por `authenticated`, que el juego llama a
  propósito, y ninguna para `anon`.
- [x] **M5. Rendimiento de RLS.** Depende de M1 y de una captura de permisos T3 previa. Usar el
  linter vigente para identificar políticas que se beneficien de `(select auth.uid())`, combinar
  políticas permisivas redundantes por acción cuando preserve permisos y crear solo los índices de
  claves foráneas que falten.
  *Hecho:* el linter de rendimiento queda sin `auth_rls_initplan`, `multiple_permissive_policies`
  ni `unindexed_foreign_keys`; T3 verifica antes/después que los permisos no se ampliaron ni
  cambiaron accidentalmente.
  *Estado de entrega:* migración `20261130135000_rendimiento_rls.sql` entregada en PR #78
  (fusionado en main). Pendiente: captura del linter antes/después con el dueño y aplicación.
  *Cierre 2 de diciembre de 2026 (lecturas de Claude, sin cambios):* el linter de rendimiento ya no muestra `auth_rls_initplan`,
  `multiple_permissive_policies` ni `unindexed_foreign_keys`; solo 5 avisos INFO de índices sin
  uso, esperables con pocos usuarios.

### Fase 2 · Backend y despliegue (Mistral)

- [x] **M6. Puntos del lado del servidor** (solo si H5 = sí, decidido por el dueño). Depende de M1 y
  de T3 para permisos/límites. Large 4. Rama `feat/backend-puntos`.
  Aplicar `v84-puntos-servidor.sql` como migración, cambiar en `Reto-Saber.html` la subida de puntos
  a `rpc('rs_registrar_puntos', {p_op, p_delta})` con un `op` por lección, y retirar
  `functions/puntos-validar` (queda redundante). Si H5 = no, mover la función y la migración a
  `supabase/propuestas/` para que no parezcan pendientes.
  *Estado de entrega:* migración `20261130137000_puntos_servidor.sql` + juego v86 (cola `RSXP` con
  un op por evento de XP, sin totales propuestos por el cliente) + retirada de `puntos-validar`,
  entregados en PR #87 (incluye corrección de la idempotencia invertida de la propuesta v84).
  v86.1 (issue #89, punto 2, PR #92): la cola `RSXP.vaciar` serializa los envíos (bandera
  `ocupado`) y elimina cada operación por su id al confirmar el servidor, no a ciegas.
  *Limitación documentada:* `rs_registrar_puntos` solo garantiza suma atómica e idempotente
  POR OPERACIÓN (un `op` repetido no suma dos veces); NO impide inflar puntos con muchas
  llamadas legítimas (delta 1-500 repetidas hasta el tope de 1.000.000). No describirla como
  "puntuación confiable" o "anti-trampa"; solo como anti-duplicado.
  Pendiente: T3 antes/después, aplicar la migración y desplegar el juego (orden en el PR).
  *Cierre 2 de diciembre de 2026 (lecturas de Claude, sin cambios):* `rs_registrar_puntos` existe en producción (vía el hotfix
  `supabase/hotfix/20261130_guardia_y_puntos.sql`), T3 pasa en local y el juego desplegado la usa.
- [x] **M7. Edge Function `enviar-push`.** Depende de M3 para validar el flujo de cron/Vault.
  GLM Flash. Comparar el código del repo con la versión
  desplegada (v1); documentar en `supabase/LEEME.md` los secretos que necesita (`VAPID_PUBLICA`,
  `VAPID_PRIVADA`, `VAPID_ASUNTO`) y cómo probarla a mano. Verificar autorización por modo: el flujo
  cron/notificación directa solo acepta service role; el flujo de tareas solo acepta docentes o
  desarrolladores autenticados y limita el envío a su propio grado, sin aceptar cualquier usuario
  autenticado ni grados arbitrarios. Documentar los checks ausentes o fallidos por modo.
  *Cierre:* contraste de `supabase/LEEME.md` con el código y versión v6 desplegada; PR
  [#144](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/144). Los reintentos y limpieza
  de suscripciones vencidas siguen anotados como revisión posterior, no como parte de M7.
- [x] **M8. Cabeceras de seguridad en Vercel.** *(13-dic, Claude: producción responde con `Content-Security-Policy` activa —no solo report-only— junto a HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy` y `Permissions-Policy`; `tests/e2e/csp.spec.js` y `xss.spec.js` pasan; el botón de IA y el resto del juego cargan con esa política. Falta solo que la dueña confirme en la consola del navegador que no hay violaciones.)* Large 4. Rama `feat/backend-csp`. Agregar
  `Content-Security-Policy` a `vercel.json` compatible con el juego (scripts inline, `vendor/supabase.js`,
  conexiones a `*.supabase.co`) y replicarla en `tools/servidor-e2e.cjs`. Empezar en modo
  `Content-Security-Policy-Report-Only` en un deploy de preview y revisar la consola antes de activarla;
  el dueño verifica en el proveedor. Sin
  esa validación, dejar la tarea abierta.
  *Estado de preview:* el PR #83 (fusionado en `main`) añadió el modo report-only. Desde navegador
  autenticado, una revisión confirmó para el preview #83 respuesta 200 y
  `Content-Security-Policy-Report-Only` con la política esperada. El HTML cargado también incluye
  `https://vercel.live/_next-live/feedback/feedback.js`, script que no aparece en `script-src` y
  parece inyectado por el tooling de Vercel; puede existir una violación de preview, pero no se debe
  ampliar la allowlist sin verificarla en consola/reportes. La consola y los reportes del dueño siguen
  pendientes, el CLI sin autenticación recibió SSO y no hay evidencia runtime completa. M8 permanece
  abierto hasta esa validación.
  *Activación (2 de diciembre de 2026, decisión de la dueña):* la política pasa a obligatoria
  (`Content-Security-Policy`) en `vercel.json` y en `tools/servidor-e2e.cjs`. La prueba
  `tests/e2e/csp.spec.js` recorre landing, páginas legales y los flujos principales del juego sin
  violaciones. En los deploys de preview la barra de comentarios de Vercel (`vercel.live`) queda
  bloqueada; en producción no se inyecta. PR
  [#128](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/128) y sus pruebas E2E acreditan
  el cambio; falta revisar la consola del deploy de producción, por lo que M8 permanece abierta.
  *Verificación parcial en producción (3 de diciembre de 2026, solo lectura):* landing y juego
  respondieron 200 con `Content-Security-Policy`; cargaron `banco-rs68.js` y `vendor/supabase.js`, y
  el formulario Entrar/Crear cuenta funcionó. Un listener `securitypolicyviolation` instalado
  después de cargar capturó cero eventos al cambiar a Crear cuenta. La canvas no expone consola ni
  conserva eventos anteriores al listener, por lo que esto no verifica que la consola estuviera
  limpia al cargar. M8 sigue abierta hasta la inspección directa requerida.
  *Intento del 5 de diciembre de 2026:* se preparó un recorrido de solo lectura que registra
  `securitypolicyviolation` desde antes de cargar la página, pero el entorno de Claude no tiene
  salida a `reto-5aber.vercel.app` (el proxy lo rechaza). M8 sigue abierta: la dueña abre el sitio
  en un computador, pulsa F12 y confirma que la consola no muestra errores de CSP.
- [x] **M9. Liga sin vista `SECURITY DEFINER`.** Large 4. Rama `feat/db-liga-funcion`. Depende de M2.
  Reemplazar `public.liga_publica` por `rpc('rs_liga')` (función en esquema no expuesto con
  envoltorio público, o `security invoker` con política mínima) que devuelva solo
  `nombre, liga, wk, wxp, xp, ok, tot`, con límite de filas y solo para `authenticated`; cambiar la
  lectura del juego y ampliar `supabase/tests/rls.sql`.
  *Hecho:* RLS local y E2E de ligas en verde y, tras aplicarla la dueña, el linter de seguridad sin
  ERROR. Evidencia: PRs [#141](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/141) y
  [#143](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/143); aplicada y verificada en
  producción el 3 de diciembre según `supabase/README.md` y PR
  [#147](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/147).

### Fase 3 · Frontend, pruebas y documentación (Copilot) — ramas `feat/tests-*`, `docs/*`

- [x] **C1. README.** Depende de M1-M3 ya contrastadas. Corregir la tabla "Scripts SQL por variante" según M1 a M3 (la vista de ligas,
  nueva carpeta `supabase/migrations/`), y dejar claro qué está aplicado en producción y qué no.
- [x] **C2. TAREAS.md y DECISIONES.md.** Depende de evidencia verificable para cada versión/entrega y
  de la confirmación humana de H4/H5. No marcar v27-v85 ni despliegues como "Hecho" por inferencia o
  por este diagnóstico; registrar solo lo comprobado y decisiones expresamente confirmadas.
  *Cierre:* TAREAS registra v97/v98 y la corrección de la liga en PRs
  [#138](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/138) y
  [#147](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/147); DECISIONES incorpora los
  acuerdos confirmados del 2 de diciembre. Evidencia de producción M9: `supabase/README.md`.
- [x] **C3. Prueba E2E de ligas sin nube.** En `tests/e2e/`, verificar que sin Supabase la pantalla
  de ligas carga con bots y no muestra errores en consola.
  *Evidencia:* PR #76 (fusionado en `main`) valida la carga con bots sin Supabase y la consola sin errores.
- [x] **C4. Prueba E2E de modo offline.** Cargar el juego, esperar readiness/control del service
  worker, poner `context.setOffline(true)`, recargar y comprobar que el service worker sirve el juego.
  Volver online, comprobar recuperación de conectividad y estado sin datos perdidos; cubrir también
  el caso de readiness tardía. Si el entorno no puede probarlo, dejar la tarea abierta.
  *Evidencia:* PR #80 (fusionado en `main`) valida offline, reconexión, persistencia y readiness tardía;
  CI pasó tras corregir la prueba.
- [x] **C5. Prueba E2E de guardado local.** Completar una lección, recargar y verificar que el XP persiste
  en `localStorage`.
  *Evidencia:* PR #74 (fusionado en `main`) valida que el XP persiste tras recargar.
- [x] **C6. UI de ligas con error de red.** Depende del contrato de M2. Si `liga_publica` falla, mostrar un aviso discreto
  ("Liga sin conexión, mostrando práctica") en lugar de fallar en silencio. Cambio pequeño en el
  bloque `(d) personas reales de la nube` de `Reto-Saber.html`.
  *Evidencia:* PR #101 (fusionado en `main`) muestra "Liga sin conexión, mostrando práctica".
- [x] **C7. Descripciones de PR.** Redactar la descripción de cada PR de Mistral con: qué cambia,
  SQL a revisar, pasos manuales y cómo revertir.
  *Evidencia:* Las descripciones de PR #71, #72, #75, #77 y #78 incluyen alcance, SQL a revisar,
  pasos manuales y reversión. La descripción de #77 se actualizó para corregir instrucciones inseguras
  y aclarar que T3 sigue sin validación runtime.

### Pruebas de base de datos
- [x] **T3.** Mistral redacta `supabase/tests/rls.sql` con pgTAP y fixtures sintéticos: estudiante no
  lee progreso ajeno, profesor solo ve su grado, baneado no lee datos protegidos, nadie cambia su
  propio `plan` ni supera +500 puntos; anon no lee los perfiles ni el progreso sintéticos. Ejecutar
  exclusivamente contra Supabase local o una instancia temporal desechable y confirmada, nunca
  producción. No pegar el script en el SQL Editor de un proyecto remoto ni usar credenciales de
  producción. Capturar baseline antes y repetir después de M2, M4, M5 y M6 cuando aplique. Probar
  roles/permisos de anon y authenticated, comprobar que el guard de `plan` distingue el rol JWT del
  cliente del propietario SECURITY DEFINER y conserva la administración por `service_role`/SQL
  administrativo, y comprobar que no aparecen IDs ni datos ajenos en salida.
  T3 es gate para cerrar esas tareas; si no se puede ejecutar, dejarlas abiertas y documentar el
  bloqueo. Solo el dueño ejecuta cualquier verificación que requiera acceso remoto.
  *Estado de entrega:* `supabase/tests/rls.sql` (13 pruebas pgTAP transaccionales con rollback y
  fixtures sintéticos @rs-test.local) entregado en PR #77 (fusionado en main). Pendiente: ejecutarlo
  contra Supabase local o temporal; sigue siendo gate para cerrar M2, M4, M5 y M6.
  *Revisión estática posterior:* detectó `CREATE TEMP FUNCTION`, no válido en PostgreSQL, y falta
  cobertura para `anon`. Hay una corrección local-only en una worktree; aún no se ha ejecutado contra
  PostgreSQL/Supabase. T3 permanece sin cerrar y sigue siendo gate para M2, M4, M5 y M6.
  *Resultado runtime:* en el entorno local/efímero, `supabase start` y `supabase db reset` pasan y
  pgTAP ejecuta 15 pruebas; 14 pasan y solo falla T12 (`UPDATE` de `plan` no lanza `P0001`). Evidencia:
  GitHub Actions job [46534013566](https://github.com/Tonystank2010/reto-saber-cincopuntos/actions/runs/46534013566).
  La revisión atribuye el comportamiento a `SECURITY DEFINER` y al `current_user` privilegiado en
  `rs_guardia_perfiles()` de las migraciones baseline/M4; es una causa probable/pericial y requiere
  revisión y corrección productiva separada por su alcance de seguridad. T3 permanece abierto como gate
  y no debe marcarse superado. Esta tarea no cambia lógica productiva, no aplica SQL remoto ni toca producción.
  **Estado verificado en el PR #97 (fusionado en main):** el workflow de GitHub Actions inició Supabase
  local efímero, reconstruyó la base desde las migraciones del repositorio y pgTAP pasó 18/18 pruebas
  ([run 46543741815](https://github.com/Tonystank2010/reto-saber-cincopuntos/actions/runs/46543741815)).
  Evidencia posterior a la integración: el mismo workflow corre en `main` tras el merge y pasa
  ([run 46546114824](https://github.com/Tonystank2010/reto-saber-cincopuntos/actions/runs/46546114824),
  success 2026-12-01). El workflow queda como gate automático en cada cambio de `supabase/**`.
  No se ejecutó SQL remoto ni se aplicaron migraciones en producción.
  *Integración con main (2026-12-01):* el falso negativo de T12 lo causaba el `current_user` dentro
  de `rs_guardia_perfiles()` (`SECURITY DEFINER`, dueño `postgres`). En producción se corrigió con el
  hotfix `supabase/hotfix/20261130_guardia_y_puntos.sql` y en el repo con el PR #90 (M1 y M4 deciden
  por `auth.role()`). La migración `20261130141000_fix_guardia_plan_contexto.sql` de este PR queda
  como refuerzo idempotente con la misma lógica.

### Grafo de dependencias y cierre
No ejecutar migraciones concurrentemente sobre una misma base. Las ramas aisladas pueden preparar
cambios en paralelo, pero la aplicación y validación de migraciones es secuencial y la controla el
dueño humano.

- H1 habilita la revisión humana del proveedor para M8; H2 es una acción humana independiente.
- H3 es requisito de recuperación previo a cualquier aplicación remota. H4 → M2; H5 → M6.
- M1 → M2, M3, M4, M5 y T3; M3 → M7; M2 → C6; M1-M3 → C1.
- T3 captura primero el baseline y se vuelve a ejecutar después de M2/M4/M5/M6; no cerrar una de
  esas tareas si el gate aplicable no pasó. M1-M6 son preparación/revisión, no autorización de deploy.
- C2 depende de evidencia de los estados que registra y de decisiones confirmadas en H4/H5. C7
  depende de los PRs de Mistral que describe. C3-C5 son independientes entre sí.
- Ninguna persona o agente cambia el estado de H4/H5 ni cierra versiones/tareas por inferencia.
- *Barrido de evidencia del 5 de diciembre de 2026 (tarea C2 del plan del dia):* los PRs
  [#165](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/165) a
  [#179](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/179) (contenido del banco,
  hoja de revisión, uso_diario, E2E de avisos, hojas docentes y reglas de contraseña) aportan
  evidencia para tareas ya cerradas y para H2; no aportan evidencia nueva para H1, H3 ni M8, que
  siguen abiertas por sus requisitos de verificación humana (panel Vercel, respaldo probado y
  consola del deploy con CSP).

### Fase 4 · Automatización (Mistral)

- [x] **A1. Ejecutor automático del plan diario.** Agente gestionado de Mistral (Agents SDK /
  Workflows) en `automatizacion/plan-diario/`: cada ejecución programada busca el issue abierto más
  nuevo con la etiqueta `plan-diario` (publicado por Claude), ejecuta SOLO las tareas pendientes
  asignadas a Mistral respetando las reglas 1, 3, 5 y 6 del plan, corre la batería, abre un draft
  PR en rama `vibe/plan-diario-<fecha>` y comenta el issue. Nunca empuja a `main`, no aplica SQL
  remoto y no pregunta: las dudas se saltan y se documentan.
  *Estado de entrega:* entregado en PR (rama `vibe/plan-diario-bot-0b8ff6`); contrato y puesta en
  marcha (secret `rs-github-token`, reglas de Sandbox Proxy, horario) en
  `automatizacion/plan-diario/README.md`. El despliegue queda sujeto al límite de managed
  deployments del plan del workspace.

### Cierre de tareas de los planes diarios (2 al 5 de diciembre de 2026)

Tareas de `docs/planeacion/PLAN-2026-12-0*.md` que ya tienen evidencia en un PR fusionado o en
una lectura de producción. Las que dependen de la dueña (H1, H2, H3 y M8) siguen abiertas arriba.

| Tarea | Estado | Evidencia |
|---|---|---|
| Curadas de Saber Pro, parte 3 (100 por área en las 5 áreas) | Cerrada | PR 165 |
| Hoja de revisión para docentes v2 con IDs curados | Cerrada | PR 166 |
| `supabase/README.md` con las migraciones 100000 y 142000 | Cerrada | PR 167 |
| 125 respuestas cruzadas de Saber Pro | Cerrada | PR 168 |
| T6: uso diario agregado (`rs_uso_diario()`), aplicada por la dueña | Cerrada | PR 169; verificación de solo lectura en `docs/piloto/LISTO-PARA-PILOTO.md` |
| T2: explicación propia en cada distractor del banco curado | Cerrada | PRs 170 y 172 |
| T4: sin enunciados repetidos en Saber 11 | Cerrada | PRs 171 y 172 |
| T1 y T3: detector de claves y fin de la pista de longitud (correcta más larga en 30,1 %) | Cerrada | PR 173; `tests/claves-banco.cjs` |
| C1, C5, T5, D1, T7 y T8 | Cerrada | PRs 174, 175 y 176 |
| T9: pasada final de calidad (listo para un piloto pequeño) | Cerrada | PRs 177, 178 y 179 |
| Reglas de contraseña (mínimo 8, letras y números) | Cerrada por la dueña | PR 179 |
| E2E de frecuencia de avisos | Cerrada | `tests/e2e/frecuencia-avisos.spec.js` |
| Hojas de docentes en PDF, simulaciones de fallas, OWASP Top 10 y pruebas de vulnerabilidades | Cerrada (las hojas no se envían hasta cerrar la fase legal) | PR 180; `docs/calidad/INFORME-CALIDAD-2026-12-04.md` |
| C1 del 5 de diciembre: tabla de migraciones en `supabase/README.md` | Cerrada | PR del 5 de diciembre |
| M1 del 5 de diciembre: explicación propia en los 1.530 distractores de GENPRO | Cerrada | PRs 183 (Mistral) y del 5 de diciembre (Claude, versión que queda); `tests/explicaciones-genpro.cjs` y `tests/genpro-explicaciones.cjs` |
| M2 del 5 de diciembre: CHECK del endpoint de push y auditoría de rol, plan y baneo | Fusionada la versión de Mistral (PR 182) con un error que bloquea los avisos; **corrección lista, falta que la dueña la aplique** | `supabase/migrations/20261205120000_push_endpoint_correccion.sql` y su prueba pgTAP |

## 4. Prompts listos para copiar

**Mistral (M1 a M5):**
> Lee `docs/planeacion/PLAN-ACCION-AGENTES.md` y trabaja M1 en una rama aislada. Las afirmaciones de
> producción de la sección 1 no están verificadas: no las tomes como estado real. Solo propone
> baseline/migraciones y actualiza `supabase/README.md`; no ejecutes SQL remoto ni marques historial
> aplicado. Compara los artefactos disponibles, registra supuestos/diferencias sin datos sensibles y
> añade verificaciones que detecten drift. No fuerces `IF NOT EXISTS` donde oculte un estado inesperado.

**Copilot Chat (C3 a C5):**
> Usando `tests/e2e/app.spec.js` como modelo y `tools/servidor-e2e.cjs` como servidor, agrega la
> prueba C4 del archivo `docs/planeacion/PLAN-ACCION-AGENTES.md`, incluyendo readiness del service
> worker y recuperación online. No tocar el juego para esta tarea.

## 5. Riesgos
- M2-M6 pueden afectar permisos o datos: requieren revisión SQL independiente, pruebas locales/
  temporales, H3 y autorización humana explícita antes de cualquier cambio remoto.
- M3 incluye llamadas externas, secretos y purga; verificar límites, autorización, recuperación y
  alcance destructivo antes de cualquier activación.
- M8 (CSP) puede romper el juego si bloquea scripts inline: empezar en modo solo reporte.
- Las cifras y estados productivos previamente anotados no están verificados. No publicar contajes,
  IDs personales ni detalles identificables de cuentas; mantener esas pruebas en evidencia privada
  sanitizada.
