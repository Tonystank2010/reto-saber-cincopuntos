# Supabase

Que script ejecutar segun la variante que uses. **No mezclar conjuntos.**

## Juego HTML (public/juego/Reto-Saber.html) — la app publicada en Vercel

- `schema.sql` — esquema completo y vigente (19 secciones idempotentes): perfiles, progreso, auditoria, tareas, push_suscripciones, duelos, cupo, RLS, guardianes de columnas y puntos, derecho al olvido, purga automatica y planes (basico/educativo/pro/premium/desarrollador). La vista `liga_publica` NO esta aqui: vive en `ligas.sql`. Este README no registra evidencia verificable de que esa vista se haya aplicado en produccion.
- `migraciones/` — pasos de migracion de secciones concretas, listos para copiar al SQL Editor (por ejemplo `v83-seccion-19.sql`). Cada archivo es copia exacta de la seccion correspondiente del schema y los tests verifican que sigan identicas. Ejecutar solo si el schema completo ya estaba aplicado con la version anterior.
- `migrations/` — historial versionado estilo CLI de Supabase (M1-M3 del plan de agentes, `docs/planeacion/PLAN-ACCION-AGENTES.md`). Incluye el baseline `20261130130000_base_produccion.sql` (secciones 1 a 14 mas columna plan), seguido por migraciones incrementales con timestamp y bloque final `-- VERIFICACION`. El baseline solo sirve para crear una base vacia: no aplicarlo sobre una base existente. Los archivos estan versionados y sus PRs fusionados no prueban que se hayan aplicado en produccion; el estado confirmado se registra en la seccion siguiente. `supabase db reset` en CI valida la secuencia en una base efimera, no el estado de produccion. La persona duena revisa, hace backup y autoriza cualquier aplicacion remota.

### Estado de produccion — 2 de diciembre de 2026

- Migraciones aplicadas: 131, 132, 133, 134, 141000, 135 y 136.
- La migracion 137000 esta cubierta por el hotfix equivalente `supabase/hotfix/20261130_guardia_y_puntos.sql`.
- La migracion 142000 esta pendiente de aplicar.
- La migracion 130000 (`20261130130000_base_produccion.sql`) es solo para bases de datos vacias; no aplicarla sobre una base existente.

No ejecutar SQL remoto desde este repositorio; la aplicacion en produccion requiere autorizacion de la persona duena.

La configuracion de nube del juego vive en `window.RS_NUBE` (bloque b10 del HTML): URL y anon key. La anon key es publica por diseno; la proteccion real es la RLS de cada tabla.

## Estado de produccion (segun el plan del 3 de diciembre de 2026; actualizar en cada aplicacion)

- **Aplicadas y verificadas en produccion** (1 de diciembre de 2026): `20261130131000_seccion15_push_racha.sql` (131), `20261130132000_seccion16_purga.sql` (132), `20261130133000_seccion17_tope_desarrollador.sql` (133), `20261130134000_endurecer_helpers.sql` (134), `20261130135000_rendimiento_rls.sql` (135), `20261130136000_liga_publica.sql` (136) y `20261130141000_fix_guardia_plan_contexto.sql` (141000).
- **`20261130137000_puntos_servidor.sql` (137000): NO aplicar como migracion.** Su contenido ya esta en produccion via el hotfix `hotfix/20261130_guardia_y_puntos.sql` (30 de noviembre de 2026); ejecutarlo de nuevo fallaria por objetos ya existentes.
- **Aplicada y verificada en produccion** (2 de diciembre de 2026): `20261130142000_revoke_execute_funciones.sql` (142000). Comprobado con una consulta de solo lectura de `has_function_privilege`: `anon` no ejecuta `rs_mi_plan()` ni `rs_tope_desarrollador()`, y `authenticated` conserva `rs_mi_plan()`.
- **Nunca aplicar en produccion:** `20261130130000_base_produccion.sql` (solo sirve para crear bases vacias).
- Sin evidencia de aplicacion no se marca nada como aplicado: los PR fusionados no prueban que el SQL se haya ejecutado en produccion; lo acredita la persona duena tras ejecutarlo en el SQL Editor.

## Variante React (src/) — laboratorio, NO se publica

- `progreso.sql` — tablas minimas que la app React usa hoy: `perfiles` y `progreso` con RLS.
- `ligas.sql` — vista publica `liga_publica` para ligas y duelos. Ejecutar despues de `progreso.sql`.
- `esquema-inicial.sql` — propuesta de esquema general (nucleo, auditoria, reportes). Opcional.

La variante React toma `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` del entorno al compilar.

## Reglas permanentes

- Nunca usar la clave `service_role` en el navegador: solo en Edge Functions (`SUPABASE_SERVICE_ROLE_KEY` como secreto de la funcion) o en el Vault de Supabase (secreto `rs_service_role` para el cron).
- Probar cualquier SQL nuevo en una base desechable antes de tocar produccion.
- No editar politicas RLS directamente en produccion: cambiarlas aqui, en el schema, y aplicar con la migracion correspondiente.
