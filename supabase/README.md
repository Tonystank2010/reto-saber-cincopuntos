# Supabase

Que script ejecutar segun la variante que uses. **No mezclar conjuntos.**

## Juego HTML (public/juego/Reto-Saber.html) — la app publicada en Vercel

- `schema.sql` — esquema completo y vigente (19 secciones idempotentes): perfiles, progreso, auditoria, tareas, push_suscripciones, duelos, cupo, RLS, guardianes de columnas y puntos, derecho al olvido, purga automatica y planes (basico/educativo/pro/premium/desarrollador). La vista `liga_publica` NO esta aqui: vive en `ligas.sql`. Este README no registra evidencia verificable de que esa vista se haya aplicado en produccion.
- `migraciones/` — pasos de migracion de secciones concretas, listos para copiar al SQL Editor (por ejemplo `v83-seccion-19.sql`). Cada archivo es copia exacta de la seccion correspondiente del schema y los tests verifican que sigan identicas. Ejecutar solo si el schema completo ya estaba aplicado con la version anterior.
- `migrations/` — historial versionado estilo CLI de Supabase (M1-M3 del plan de agentes, `docs/planeacion/PLAN-ACCION-AGENTES.md`). Incluye el baseline `20261130130000_base_produccion.sql` (secciones 1 a 14 mas columna plan), seguido por migraciones incrementales con timestamp y bloque final `-- VERIFICACION`. El baseline solo sirve para crear una base vacia: no aplicarlo sobre una base existente. Los archivos estan versionados y sus PRs fusionados no prueban que se hayan aplicado en produccion; no hay evidencia disponible de esa aplicacion. `supabase db reset` en CI valida la secuencia en una base efimera, no el estado de produccion. La persona duena revisa, hace backup y autoriza cualquier aplicacion remota.

La configuracion de nube del juego vive en `window.RS_NUBE` (bloque b10 del HTML): URL y anon key. La anon key es publica por diseno; la proteccion real es la RLS de cada tabla.

## Variante React (src/) — laboratorio, NO se publica

- `progreso.sql` — tablas minimas que la app React usa hoy: `perfiles` y `progreso` con RLS.
- `ligas.sql` — vista publica `liga_publica` para ligas y duelos. Ejecutar despues de `progreso.sql`.
- `esquema-inicial.sql` — propuesta de esquema general (nucleo, auditoria, reportes). Opcional.

La variante React toma `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` del entorno al compilar.

## Reglas permanentes

- Nunca usar la clave `service_role` en el navegador: solo en Edge Functions (`SUPABASE_SERVICE_ROLE_KEY` como secreto de la funcion) o en el Vault de Supabase (secreto `rs_service_role` para el cron).
- Probar cualquier SQL nuevo en una base desechable antes de tocar produccion.
- No editar politicas RLS directamente en produccion: cambiarlas aqui, en el schema, y aplicar con la migracion correspondiente.
