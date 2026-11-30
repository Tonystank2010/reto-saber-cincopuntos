-- M2 (plan de agentes) - vista liga_publica para ligas y duelos con personas reales.
-- Decision del dueno (H4, confirmada en la sesion de trabajo): la liga SOLO es
-- visible para usuarios con sesion; anon pierde el acceso.
--
-- Por que la vista omite RLS (justificacion del aviso security_definer_view):
--   * Las ligas exigen leer el minimo agregado de OTRAS cuentas; con
--     security_invoker = on el RLS de `progreso` reducira la vista a la fila
--     propia y la liga quedaria vacia.
--   * La alternativa (una politica de lectura de progreso ajeno) expondria el
--     jsonb `datos` completo (respuestas, historial, racha) a cualquier cuenta.
--   * La vista limita la exposicion a las 8 columnas que consume el juego
--     (Reto-Saber.html ~3310): nombre visible, liga, semana y agregados.
--     Nunca user_id, correos, respuestas ni historiales.
--
-- Reemplaza la vista previa (ligas.sql, v41), que exponia user_id y updated_at
-- y concedia lectura a anon.

drop view if exists public.liga_publica;

create view public.liga_publica as
select
  coalesce(nullif(trim(pf.nombre), ''), nullif(trim(j.usuario->>'name'), ''), 'Estudiante') as nombre,
  coalesce((j.usuario->>'liga')::int, 0)  as liga,
  coalesce((j.usuario->>'wk')::int, 0)    as wk,
  coalesce((j.usuario->>'wxp')::int, 0)   as wxp,
  coalesce((j.usuario->>'xp')::int, 0)    as xp,
  coalesce((j.usuario->>'ok')::int, 0)    as ok,
  coalesce((j.usuario->>'tot')::int, 0)   as tot
from public.progreso p
cross join lateral jsonb_each(p.datos->'users') as j(clave, usuario)
left join public.perfiles pf on pf.id = p.user_id;

revoke select on public.liga_publica from anon;
grant select on public.liga_publica to authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--   select count(*) from information_schema.views
--     where table_schema='public' and table_name='liga_publica';
--     -> 1
--   select column_name from information_schema.columns
--     where table_schema='public' and table_name='liga_publica' order by ordinal_position;
--     -> nombre, liga, wk, wxp, xp, ok, tot (sin user_id ni updated_at)
--   select grantee, privilege_type from information_schema.role_table_grants
--     where table_schema='public' and table_name='liga_publica' and privilege_type='SELECT';
--     -> solo 'authenticated' (anon NO debe aparecer; decision H4)
--   Con sesion:  select * from liga_publica limit 5;   -> filas de la liga
--   Sin sesion:  select * from liga_publica limit 5;   -> permission denied
-- =====================================================================
