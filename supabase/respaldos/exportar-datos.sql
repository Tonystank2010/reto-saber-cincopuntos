-- =====================================================================
-- RESPALDO DE DATOS PARA EL PLAN GRATUITO (H3) - solo lectura
-- supabase/respaldos/exportar-datos.sql
--
-- Para que: Supabase Free no guarda copias. Esta consulta devuelve TODOS los
-- datos del juego en una sola celda de texto (JSON) que la duena guarda en
-- su computador. No cambia nada en la base.
--
-- Como usarla (2 minutos, sin instalar nada):
--   1. Supabase > SQL Editor > New query > pegar este archivo completo > Run.
--   2. Sale una fila con la columna "respaldo". Copiar el valor de la celda
--      completo (clic derecho en la celda > Copy cell).
--   3. Pegarlo en un archivo de texto nuevo y guardarlo como
--      respaldo-reto-saber-AAAA-MM-DD.json en una carpeta de SU computador
--      (nunca en el repositorio, ni en un chat, ni en un correo: contiene
--      correos de estudiantes y las claves cifradas de sus cuentas).
--   4. Revisar el final de la celda: "filas" cuenta las filas de cada tabla.
--
-- Cuando: antes de aplicar cualquier migracion y, durante el piloto, una vez
-- por semana. Restaurar: supabase/respaldos/restaurar-datos.sql.
-- Probado de punta a punta en Postgres local el 10-dic-2026 (ver
-- supabase/BACKUP.md, seccion 6).
-- =====================================================================

with
usuarios as (
  select instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
         created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  from auth.users
),
identidades as (
  -- Cuentas con correo y clave: GoTrue guarda tambien una identidad por usuario.
  select coalesce(json_agg(to_jsonb(i) - 'email'), '[]'::json) as filas
  from auth.identities i
)
select json_build_object(
  'formato', 'reto-saber-respaldo',
  'version', 1,
  'generado', now(),
  'usuarios',           (select coalesce(json_agg(u), '[]') from usuarios u),
  'identidades',        (select filas from identidades),
  'perfiles',           (select coalesce(json_agg(t), '[]') from public.perfiles t),
  'progreso',           (select coalesce(json_agg(t), '[]') from public.progreso t),
  'push_suscripciones', (select coalesce(json_agg(t), '[]') from public.push_suscripciones t),
  'duelos',             (select coalesce(json_agg(t), '[]') from public.duelos t),
  'tareas',             (select coalesce(json_agg(t), '[]') from public.tareas t),
  'rs_ops_puntos',      (select coalesce(json_agg(t), '[]') from public.rs_ops_puntos t),
  'auditoria',          (select coalesce(json_agg(t), '[]') from public.auditoria t),
  'demo_control',       (select coalesce(json_agg(t), '[]') from public.demo_control t),
  'filas', json_build_object(
    'usuarios',           (select count(*) from auth.users),
    'perfiles',           (select count(*) from public.perfiles),
    'progreso',           (select count(*) from public.progreso),
    'push_suscripciones', (select count(*) from public.push_suscripciones),
    'duelos',             (select count(*) from public.duelos),
    'tareas',             (select count(*) from public.tareas),
    'rs_ops_puntos',      (select count(*) from public.rs_ops_puntos),
    'auditoria',          (select count(*) from public.auditoria)
  )
) as respaldo;
