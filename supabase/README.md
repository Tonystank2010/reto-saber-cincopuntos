# Supabase

Que script ejecutar segun la variante que uses. **No mezclar conjuntos.**

## Juego HTML (public/juego/Reto-Saber.html) — la app publicada en Vercel

- `schema.sql` — esquema completo y vigente (19 secciones idempotentes): perfiles, progreso, auditoria, tareas, push_suscripciones, duelos, cupo, RLS, guardianes de columnas y puntos, derecho al olvido, purga automatica y planes (basico/educativo/pro/premium/desarrollador). La liga (`rs_liga()`, M9) NO esta aqui: vive en `ligas.sql` y en la migracion `20261204100000_liga_funcion.sql` (aplicada en produccion el 3 de diciembre de 2026, ver «Estado de produccion»).
- `migraciones/` — pasos de migracion de secciones concretas, listos para copiar al SQL Editor (por ejemplo `v83-seccion-19.sql`). Cada archivo es copia exacta de la seccion correspondiente del schema y los tests verifican que sigan identicas. Ejecutar solo si el schema completo ya estaba aplicado con la version anterior.
- `migrations/` — historial versionado estilo CLI de Supabase (M1-M3 del plan de agentes, `docs/planeacion/PLAN-ACCION-AGENTES.md`). Incluye el baseline `20261130130000_base_produccion.sql` (secciones 1 a 14 mas columna plan), seguido por migraciones incrementales con timestamp y bloque final `-- VERIFICACION`. El baseline solo sirve para crear una base vacia: no aplicarlo sobre una base existente. Los archivos estan versionados y sus PRs fusionados no prueban que se hayan aplicado en produccion; el estado confirmado se registra en la seccion «Estado de produccion». `supabase db reset` en CI valida la secuencia en una base efimera, no el estado de produccion. La persona duena revisa, hace backup y autoriza cualquier aplicacion remota.

La configuracion de nube del juego vive en `window.RS_NUBE` (bloque b10 del HTML): URL y anon key. La anon key es publica por diseno; la proteccion real es la RLS de cada tabla.

## Estado de produccion (segun el plan del 5 de diciembre de 2026; actualizar en cada aplicacion)

- **Aplicadas y verificadas en produccion** (1 de diciembre de 2026): `20261130131000_seccion15_push_racha.sql` (131), `20261130132000_seccion16_purga.sql` (132), `20261130133000_seccion17_tope_desarrollador.sql` (133), `20261130134000_endurecer_helpers.sql` (134), `20261130135000_rendimiento_rls.sql` (135), `20261130136000_liga_publica.sql` (136) y `20261130141000_fix_guardia_plan_contexto.sql` (141000).
- **`20261130137000_puntos_servidor.sql` (137000): NO aplicar como migracion.** Su contenido ya esta en produccion via el hotfix `hotfix/20261130_guardia_y_puntos.sql` (30 de noviembre de 2026); ejecutarlo de nuevo fallaria por objetos ya existentes.
- **Aplicada y verificada en produccion** (3 de diciembre de 2026, confirmado por la duena): `20261130142000_revoke_execute_funciones.sql` (142000). Comprobado con una consulta de solo lectura de `has_function_privilege`: `anon` no ejecuta `rs_mi_plan()` ni `rs_tope_desarrollador()`, y `authenticated` conserva `rs_mi_plan()`.
- **Aplicada y verificada en produccion** (3 de diciembre de 2026, confirmado por la duena): `20261203100000_push_franjas.sql` (100000). Evidencia registrada en el plan de ese dia: lectura de `cron.job` con los cuatro jobs activos (`rs-push-manana` 14:15 UTC, `rs-push-tarde` 20:40 UTC, `rs-racha-diaria` 22:30 UTC y `rs-purga`).
- **Aplicada y verificada en produccion** (3 de diciembre de 2026, aplicada por la duena en el SQL Editor): `20261204100000_liga_funcion.sql` (M9). Comprobado con consultas de solo lectura: `to_regclass('public.liga_publica')` es NULL; `public.rs_liga()` devuelve solo `{nombre,liga,wk,wxp,xp,ok,tot}`, no es SECURITY DEFINER, `anon` no la ejecuta y `authenticated` si; `anon` tampoco ejecuta `privado.rs_liga_datos()`. El linter de seguridad ya no reporta `security_definer_view`. El juego publicado muestra las cuentas de la nube en la liga.
- **Aplicada y verificada en produccion** (4 de diciembre de 2026; revision de solo lectura en produccion registrada en PR [#179](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/179)): `20261204120000_uso_diario.sql` (T6). Comprobado: existen `public.rs_uso_diario` y `privado.rs_uso_diario_datos`; el envoltorio no es SECURITY DEFINER; devuelve solo `dia`, `personas_activas` y `respuestas`; `anon` no la ejecuta y una sesion sin plan desarrollador recibe «El uso agregado solo puede consultarlo el rol desarrollador». El asesor de seguridad (linter) no la marca.
- **Nunca aplicar en produccion:** `20261130130000_base_produccion.sql` (solo sirve para crear bases vacias).
- Sin evidencia de aplicacion no se marca nada como aplicado: los PR fusionados no prueban que el SQL se haya ejecutado en produccion; lo acredita la persona duena tras ejecutarlo en el SQL Editor.

## Variante React (src/) — laboratorio, NO se publica

- `progreso.sql` — tablas minimas que la app React usa hoy: `perfiles` y `progreso` con RLS.
- `ligas.sql` — funcion `rs_liga()` para ligas y duelos (M9: lectura protegida en el esquema `privado`, envoltorio publico SECURITY INVOKER; ya no hay vista `liga_publica`). Ejecutar despues de `progreso.sql`; el juego la lee con `rpc('rs_liga')`.
- `esquema-inicial.sql` — propuesta de esquema general (nucleo, auditoria, reportes). Opcional.

La variante React toma `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` del entorno al compilar.

## Reglas permanentes

- Nunca usar la clave `service_role` en el navegador: solo en Edge Functions (`SUPABASE_SERVICE_ROLE_KEY` como secreto de la funcion) o en el Vault de Supabase (secreto `rs_service_role` para el cron).
- Probar cualquier SQL nuevo en una base desechable antes de tocar produccion.
- No editar politicas RLS directamente en produccion: cambiarlas aqui, en el schema, y aplicar con la migracion correspondiente.
