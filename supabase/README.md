# Supabase

Que script ejecutar segun la variante que uses. **No mezclar conjuntos.**

## Juego HTML (public/juego/Reto-Saber.html) — la app publicada en Vercel

- `schema.sql` — esquema completo y vigente (19 secciones idempotentes): perfiles, progreso, auditoria, tareas, push_suscripciones, duelos, cupo, RLS, guardianes de columnas y puntos, derecho al olvido, purga automatica y planes (basico/educativo/pro/premium/desarrollador). La liga (`rs_liga()`, M9) NO esta aqui: vive en `ligas.sql` y en la migracion `20261204100000_liga_funcion.sql` (aplicada en produccion el 3 de diciembre de 2026, ver «Estado de produccion»).
- `migraciones/` — pasos de migracion de secciones concretas, listos para copiar al SQL Editor (por ejemplo `v83-seccion-19.sql`). Cada archivo es copia exacta de la seccion correspondiente del schema y los tests verifican que sigan identicas. Ejecutar solo si el schema completo ya estaba aplicado con la version anterior.
- `migrations/` — historial versionado estilo CLI de Supabase (M1-M3 del plan de agentes, `docs/planeacion/PLAN-ACCION-AGENTES.md`). Incluye el baseline `20261130130000_base_produccion.sql` (secciones 1 a 14 mas columna plan), seguido por migraciones incrementales con timestamp y bloque final `-- VERIFICACION`. El baseline solo sirve para crear una base vacia: no aplicarlo sobre una base existente. Los archivos estan versionados y sus PRs fusionados no prueban que se hayan aplicado en produccion; el estado confirmado se registra en la seccion «Estado de produccion». `supabase db reset` en CI valida la secuencia en una base efimera, no el estado de produccion. La persona duena revisa, hace backup y autoriza cualquier aplicacion remota.

La configuracion de nube del juego vive en `window.RS_NUBE` (bloque b10 del HTML): URL y anon key. La anon key es publica por diseno; la proteccion real es la RLS de cada tabla.

## Estado de produccion (actualizado el 12 de diciembre de 2026; actualizar en cada aplicacion)

Sin evidencia no se marca nada como aplicado: un PR fusionado no prueba que el SQL se haya
ejecutado en produccion. Lo acredita la persona duena tras ejecutarlo en el SQL Editor, y
Claude o Mistral lo comprueban con una consulta de solo lectura.

| Migracion | Que hace | Estado en produccion | Evidencia |
|---|---|---|---|
| `20261130130000_base_produccion.sql` | Baseline (secciones 1 a 14 y columna `plan`) | **Nunca aplicar**: solo para bases vacias | — |
| `20261130131000_seccion15_push_racha.sql` | Push y racha | Aplicada y verificada (1-dic) | Plan del 1 de diciembre |
| `20261130132000_seccion16_purga.sql` | Purga automatica | Aplicada y verificada (1-dic) | Plan del 1 de diciembre |
| `20261130133000_seccion17_tope_desarrollador.sql` | Tope del plan desarrollador | Aplicada y verificada (1-dic) | Plan del 1 de diciembre |
| `20261130134000_endurecer_helpers.sql` | Esquema `privado` y helpers | Aplicada y verificada (1-dic) | Plan del 1 de diciembre |
| `20261130135000_rendimiento_rls.sql` | RLS con `(select auth.uid())` | Aplicada y verificada (1-dic) | Plan del 1 de diciembre |
| `20261130136000_liga_publica.sql` | Vista de la liga (reemplazada por M9) | Aplicada y verificada (1-dic) | Plan del 1 de diciembre |
| `20261130137000_puntos_servidor.sql` | Puntos en el servidor | **No aplicar como migracion**: ya esta por el hotfix `hotfix/20261130_guardia_y_puntos.sql` (30-nov) | Hotfix del 30 de noviembre |
| `20261130141000_fix_guardia_plan_contexto.sql` | Guardian de perfiles sin JWT | Aplicada y verificada (1-dic) | Plan del 1 de diciembre |
| `20261130142000_revoke_execute_funciones.sql` | Quita EXECUTE de funciones internas | Aplicada y verificada (3-dic) | `has_function_privilege`: `anon` no ejecuta `rs_mi_plan()` ni `rs_tope_desarrollador()` |
| `20261203100000_push_franjas.sql` | Avisos en tres franjas | Aplicada y verificada (3-dic) | `cron.job` con `rs-push-manana`, `rs-push-tarde`, `rs-racha-diaria` y `rs-purga` |
| `20261203110000_demo_control.sql` | Interruptor de la demo | Aplicada por la duena (3-dic) | `docs/planeacion/PLAN-2026-12-03.md`: una fila con `activa = true` |
| `20261204100000_liga_funcion.sql` | M9: `rs_liga()` sin vista SECURITY DEFINER | Aplicada y verificada (3-dic) | `liga_publica` es NULL; `rs_liga()` no es definer; el linter ya no la marca |
| `20261204120000_uso_diario.sql` | T6: uso diario agregado (`rs_uso_diario()`) | Aplicada por la duena y verificada por Claude (4-dic) | PR 169; `docs/piloto/LISTO-PARA-PILOTO.md` |
| `20261205100000_push_endpoint_auditoria.sql` | M2 de Mistral (PR 182): CHECK del endpoint de push y auditoria de rol, plan y baneo | Aplicada por la duena junto con la siguiente y verificada por Claude (10-dic). Para una base nueva: **no aplicar sola**, su CHECK le niega permiso a los estudiantes; aplicar enseguida la siguiente | Produccion (solo lectura, 10-dic): no quedan `push_endpoint_https_ok`, `rs_endpoint_push_ok` ni `rs_audita_perfiles` |
| `20261205120000_push_endpoint_correccion.sql` | M2b: retira los objetos de la anterior y deja el CHECK sin funcion y la auditoria en `privado` | Aplicada por la duena despues de 20261205100000 y verificada por Claude (10-dic) | Produccion (solo lectura, 10-dic): CHECK `push_endpoint_servicio_conocido` validado y sin funciones, 0 suscripciones fuera de la regla, `authenticated` conserva INSERT, trigger `rs_auditar_perfil_trg` activo y `privado.rs_auditar_perfil()` sin EXECUTE para anon, authenticated ni public. Prueba local: `supabase/tests/push_endpoint_auditoria.sql` (18 casos) |
| `20261210100000_definer_a_privado.sql` | M10: cuerpos de `rs_registrar_puntos` y `rs_mi_plan` en `privado` (definer, `search_path = ''`) con envoltorios publicos SECURITY INVOKER; quita los dos avisos del linter | Aplicada por la duena y verificada por Claude (10-dic) | Produccion (solo lectura, 10-dic): envoltorios de `public` sin definer, cuerpos de `privado` definer con `search_path=""` y con el rechazo de op nula, anon sin EXECUTE en las 4 y authenticated con EXECUTE en las 4; el linter ya no avisa de estas dos funciones (solo queda la proteccion de contrasenas filtradas de Auth). Prueba local: `supabase/tests/definer_a_privado.sql` (26 casos) |
| `20261210130000_senales_piloto.sql` | Senales del piloto: `rs_senales()` agrega por dia regresos y personas del dia anterior (senal 1 de P03), sin nombres ni ids | Aplicada por la duena y verificada por Claude (10-dic) | Produccion (solo lectura, 10-dic): `rs_senales` invoker y `privado.rs_senales_datos` definer; los cuerpos coinciden con este archivo salvo los comentarios. Prueba `supabase/tests/senales_piloto.sql` (17 casos); documento `docs/piloto/SENALES.md` |
| `20261210150000_rol_solo_estudiante_y_alinear.sql` | **Seguridad + H3.** (1) Toda cuenta nueva nace `estudiante`: en produccion `handle_new_user` copiaba el rol de los metadatos del registro, y una cuenta creada como `profesor` veia y podia banear a los estudiantes de su grado. (2) Deja la base reconstruida desde estas migraciones igual a produccion (`creado_en`, tipos y obligatoriedad de columnas, EXECUTE de 4 funciones de trigger); en produccion esa parte no cambia nada | Aplicada por la duena (con respaldo previo) y verificada por Claude (10-dic): `handle_new_user` igual al de este archivo, sin EXECUTE para anon ni authenticated, 4 cuentas como estudiante | Prueba `supabase/tests/rol_solo_estudiante.sql` (14 casos; con la funcion de produccion fallan 6). Ensayo de recuperacion: las 19 migraciones sobre base vacia dan la misma huella de estructura que produccion (ver `BACKUP.md`, seccion 6) |
| `20261211170000_correo_unico_normalizado.sql` | Correo unico por cuenta, comparado en minusculas y sin espacios: no se puede duplicar una cuenta cambiando mayusculas o espacios del correo | Aplicada por la duena (11-dic) | Plan del 12 de diciembre (tarea M14, issue 271) |
| `20261211180000_nombre_unico.sql` | Nombre de usuario unico para las cuentas nuevas (juego y base alineados) | Aplicada por la duena (11-dic) | Plan del 12 de diciembre (tarea M14, issue 271) |
| `20261213100000_liga_fin_semana.sql` | M12 del tablero: aviso especial de liga sabado y domingo 15:00 Colombia (20:00 UTC); acepta la franja "liga" en `rs_push_franja` y crea los dos jobs; el envio real esta en la Edge Function `enviar-push` (modo liga, lee progreso y agrupa con `avisosLigaDeFilas`) | En archivo, sin aplicar. Orden: despues de la 115000 y la 12100000, con la Edge Function ya desplegada y con backup | Tablero (tarea M12, `ROLES-GROK-MISTRAL-Y-TOKENS.md` seccion 4); prueba de la logica: `tests/push-liga.cjs` |
| `20261214100000_retos.sql` | M15: tabla `public.retos` del duelo en tiempo real contra un rival real (invitacion cuando el rival no esta en linea), RLS con `(select auth.uid())` donde solo retador y retado leen y escriben su reto, sin funciones definer en `public`, y limpieza de vencidos en `privado.rs_limpiar_retos()` | En archivo, sin aplicar. Aplicar con backup; correr la pgTAP en Postgres local antes | Plan del 13 de diciembre (tarea M15); prueba: `supabase/tests/retos.sql` |
| `20261214110000_limite_ia.sql` | M18: limite diario del asistente de IA (Nemotron via OpenRouter). Tabla `public.uso_ia` (usuario, dia, conteo) con RLS activada y SIN politicas para clientes (el cliente no lee ni escribe; solo el servidor con service_role), `privado.rs_ia_usar(usuario, limite)` definer con `search_path` vacia que suma de forma atomica y devuelve si queda cupo (20 por estudiante por defecto, dia en hora de Colombia) y envoltorio `public.rs_ia_usar` invoker con EXECUTE solo para service_role | Aplicada por la duena (13-dic, con la correccion de la pgTAP del PR 319; 23/23 en local) | Plan del 13 de diciembre (tarea M18); prueba: `supabase/tests/limite_ia.sql` |
| `20261214120000_retos_transiciones.sql` | Correctiva del issue 317: endurece `retos` (INSERT exige estado 'pendiente', respondido nulo y vencimiento entre ahora y 5 minutos; la unica politica de UPDATE es del retado, que solo puede aceptar o rechazar una vez y antes del vencimiento; el retador queda sin UPDATE) y agrega el trigger `privado.rs_retos_proteger()` (definer, `search_path` vacia) que protege retador/retado/codigo/creado/vence y valida las transiciones comparando OLD y NEW; la limpieza interna solo puede pasar pendiente a caducado; el chequeo de indices del bloque VERIFICACION ya si levanta excepcion si falta uno | En archivo, sin aplicar. Aplicar con backup despues de la 20261214100000; correr la pgTAP en Postgres local antes | Issue 317 (revision posterior al merge de M15); prueba: `supabase/tests/retos.sql` (35 casos) |

### Orden de aplicacion de las migraciones pendientes (M17, actualizado el 13 de diciembre)

Ninguna de las siguientes esta aplicada en produccion (verificacion de solo lectura del
12 de diciembre en el plan del 13; el estado de cada una esta en la tabla de arriba).
Aplicar con backup previo (Database > Backups) y EN ESTE ORDEN, desde el SQL Editor:

1. `20261211100000_llaves_y_acudientes.sql`
2. `20261211130000_baneo_temporal.sql`
3. `20261211140000_llave_local.sql` (el juego nuevo llama `rs_llave_estado`, `rs_mi_llave`, `rs_reclamar_llave`, `rs_mi_baneo`: nunca aplicar la `11100000` sola si el juego nuevo ya esta desplegado)
4. Desplegar la Edge Function `enviar-push` (codigo en `supabase/functions/enviar-push/`)
5. `20261211150000_push_cinco_avisos.sql` y enseguida `20261212100000_push_franja_search_path.sql` (la correccion de search_path va pegada a la 115000)
6. `20261211160000_cuentas_anteriores_sin_llave.sql`
7. `20261213100000_liga_fin_semana.sql` (al final, con la Edge Function ya desplegada)
8. `20261214100000_retos.sql` (independiente de las anteriores; del PR de M15)
9. `20261214110000_limite_ia.sql` (independiente; del PR de M18. Antes de integrar la llamada en `api/nemotron.js`, que lo hace Claude)
10. `20261214120000_retos_transiciones.sql` (correctiva del issue 317; requiere la 20261214100000 aplicada antes)

Ya aplicadas en produccion, fuera de esta lista: `20261210100000`, `20261210130000`,
`20261210150000`, `20261211170000` y `20261211180000` (correo y nombre unicos, aplicadas por la
duena el 11-dic). Correr las pruebas pgTAP en Postgres local ANTES de aplicar nada en
produccion; nunca contra produccion.

**Nota sobre llaves y acudientes:** en produccion existen las tablas de llaves y acudientes en el
esquema `privado` (`llaves_acceso`, `llaves_usos`, `correos_permitidos`, `acudientes`,
`acudiente_semanas`), creadas fuera del historial de migraciones versionado. La estructura de
referencia esta en `20261211100000_llaves_y_acudientes.sql` (revisada en
`docs/calidad/REVISION-M11.md`, PR 215: apta; aplicar el lote `11100000` → `113000` → `114000`
→ `116000` con backup, nunca la `11100000` sola si el juego nuevo ya esta desplegado). La guia de
uso esta en `docs/ACUDIENTES-Y-LLAVES.md`. Las migraciones `20261211100000`, `113000`, `114000`,
`115000` y `116000` siguen pendientes de aplicacion; la `115000` (cinco avisos push) se aplica
tras desplegar la Edge Function `enviar-push` con las 5 franjas y junto con la correccion de
search_path `20261212100000_push_franja_search_path.sql` (revision M13 en
`docs/calidad/REVISION-M13.md`).

Pruebas pgTAP en `supabase/tests/` (solo en local o en una base desechable): `rls.sql`,
`demo_control.sql`, `uso_diario.sql`, `push_endpoint_auditoria.sql`, `definer_a_privado.sql`,
`senales_piloto.sql`, `rol_solo_estudiante.sql`, `llaves_acudientes.sql`, `baneo_temporal.sql`,
`llave_local.sql`, `push_franja_search_path.sql`, `retos.sql` (M15), `push_franja_liga.sql` (M16),
`liga.sql` (M9: `rs_liga`, 16 casos) y `limite_ia.sql` (M18: `rs_ia_usar`, 23 casos). La de
`retos.sql` quedo en 35 casos con la correctiva del issue 317.

Respaldo de datos sin instalar nada (plan gratuito): `respaldos/exportar-datos.sql` (solo
lectura) y `respaldos/restaurar-datos.sql`; instrucciones en `BACKUP.md`.

## Variante React (src/) — laboratorio, NO se publica

- `progreso.sql` — tablas minimas que la app React usa hoy: `perfiles` y `progreso` con RLS.
- `ligas.sql` — funcion `rs_liga()` para ligas y duelos (M9: lectura protegida en el esquema `privado`, envoltorio publico SECURITY INVOKER; ya no hay vista `liga_publica`). Ejecutar despues de `progreso.sql`; el juego la lee con `rpc('rs_liga')`.
- `esquema-inicial.sql` — propuesta de esquema general (nucleo, auditoria, reportes). Opcional.

La variante React toma `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` del entorno al compilar.

## Reglas permanentes

- Nunca usar la clave `service_role` en el navegador: solo en Edge Functions (`SUPABASE_SERVICE_ROLE_KEY` como secreto de la funcion) o en el Vault de Supabase (secreto `rs_service_role` para el cron).
- Probar cualquier SQL nuevo en una base desechable antes de tocar produccion.
- No editar politicas RLS directamente en produccion: cambiarlas aqui, en el schema, y aplicar con la migracion correspondiente.
