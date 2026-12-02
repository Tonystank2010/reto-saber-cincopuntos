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

-- PRIVACIDAD DEL NOMBRE (revision de supervision): perfiles.nombre lo llena
-- handle_new_user() con split_part(email,'@',1), asi que mostrar la columna de
-- perfiles expondria la parte local del correo de cada persona. El nombre visible es el
-- que el jugador eligio (datos->'users'->clave->>'name'), recortado a 40
-- caracteres; sin nombre elegido se muestra "Estudiante". El join a perfiles
-- SOLO sirve para excluir baneados.

drop view if exists public.liga_publica;

-- Los valores llegan del jsonb escrito por el cliente: un usuario con
-- "liga":"abc" (u otro texto) romperia el ::int y con ello la vista COMPLETA
-- para todos. La conversion solo castea cuando el texto es un entero de
-- hasta 9 digitos; lo demas cuenta como 0 (issue #89, punto 4).
create view public.liga_publica as
select
  coalesce(nullif(left(trim(j.usuario->>'name'), 40), ''), 'Estudiante') as nombre,
  coalesce(case when (j.usuario->>'liga') ~ '^-?[0-9]{1,9}$' then (j.usuario->>'liga')::int else 0 end, 0)  as liga,
  coalesce(case when (j.usuario->>'wk')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wk')::int   else 0 end, 0)  as wk,
  coalesce(case when (j.usuario->>'wxp')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wxp')::int  else 0 end, 0)  as wxp,
  coalesce(case when (j.usuario->>'xp')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'xp')::int   else 0 end, 0)  as xp,
  coalesce(case when (j.usuario->>'ok')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'ok')::int   else 0 end, 0)  as ok,
  coalesce(case when (j.usuario->>'tot')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'tot')::int  else 0 end, 0)  as tot
from public.progreso p
-- jsonb_each falla si 'users' no es un objeto (lo escribe el cliente): con un
-- solo usuario que guarde una lista o un texto, la vista se caeria para todos.
cross join lateral jsonb_each(case when jsonb_typeof(p.datos->'users') = 'object'
                                   then p.datos->'users' else '{}'::jsonb end) as j(clave, usuario)
left join public.perfiles pf on pf.id = p.user_id
where coalesce(pf.baneado, false) = false;

-- revoke ALL (no solo select): una vista nueva hereda la concesion de SELECT
-- a PUBLIC si alguna vez se creo con grant; revocar todos los privilegios
-- asegura que anon y authenticated partan de cero antes del grant.
revoke all on public.liga_publica from anon, authenticated;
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
--   Conversion segura: una fila con texto no numerico NO rompe la vista.
--   Tampoco la rompe una fila con users no objeto (lista, texto o null).
--     select count(*) from liga_publica;  -> consulta completa sin error
--   Baneados excluidos (coalesce(pf.baneado,false)): los perfiles con
--     baneado = true no aparecen en la liga.
--   Privacidad del nombre: la vista NUNCA usa la columna nombre de perfiles
--     (viene de split_part(email,'@',1)); ninguna fila puede coincidir con la parte
--     local de un correo (consulta con permisos del dueno):
--     select count(*) from public.liga_publica l
--       join auth.users au on split_part(au.email, '@', 1) = l.nombre;
--       -> 0 filas (ningun nombre de la liga es la parte local de un correo)
--   Con sesion:  select * from liga_publica limit 5;   -> filas de la liga
--   Sin sesion:  select * from liga_publica limit 5;   -> permission denied
-- =====================================================================
