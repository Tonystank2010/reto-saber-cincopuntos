# Supabase

Que script ejecutar segun la variante que uses. **No mezclar conjuntos.**

## Juego HTML (public/juego/Reto-Saber.html) — la app publicada en Vercel

- `schema.sql` — esquema completo y vigente (19 secciones idempotentes): perfiles, progreso, auditoria, tareas, push_suscripciones, duelos, cupo, RLS, guardianes de columnas y puntos, derecho al olvido, purga automatica y planes (basico/educativo/pro/premium/desarrollador). Ejecutar UNA vez en el SQL Editor; es idempotente, se puede re-ejecutar. La vista `liga_publica` NO esta aqui: vive en `ligas.sql` y, a la fecha, tampoco esta aplicada en produccion.
- `migraciones/` — pasos de migracion de secciones concretas, listos para copiar al SQL Editor (por ejemplo `v83-seccion-19.sql`). Cada archivo es copia exacta de la seccion correspondiente del schema y los tests verifican que sigan identicas. Ejecutar solo si el schema completo ya estaba aplicado con la version anterior.
- `migrations/` — versionado estilo CLI de Supabase (tarea M1 del plan de agentes, `docs/planeacion/PLAN-ACCION-AGENTES.md`): `20261130130000_base_produccion.sql` reproduce el estado real de produccion (secciones 1 a 14 mas columna plan). Toda migracion nueva es un archivo nuevo con timestamp, idempotente y con bloque final `-- VERIFICACION`. Nadie aplica SQL en produccion: la persona dueña revisa, hace backup y aplica.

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
