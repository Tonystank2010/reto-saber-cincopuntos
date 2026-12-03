-- M9 (plan semanal, semana 2 - Seguridad) - la liga deja de ser una vista
-- SECURITY DEFINER y pasa a ser la funcion public.rs_liga().
--
-- Por que: el linter de seguridad de Supabase marca ERROR la vista
-- liga_publica por omitir RLS. La recomendacion oficial es reemplazarla por
-- una funcion SECURITY DEFINER que devuelva solo las columnas minimas.
--
-- La funcion conserva TODAS las garantias de la vista:
--   * Solo devuelve nombre visible, liga, semana y agregados (7 columnas).
--     Nunca user_id, correos, respuestas ni historiales.
--   * Solo para usuarios con sesion (decision H4): sin EXECUTE para
--     public y anon; el juego la llama con rpc('rs_liga') ya autenticado.
--   * Privacidad del nombre: el nombre visible es el que el jugador eligio
--     (datos->'users'->clave->>'name'), recortado a 40 caracteres; sin nombre
--     elegido se muestra "Estudiante". El join a perfiles SOLO excluye baneados.
--   * Conversion segura del jsonb del cliente: solo castea enteros de hasta
--     9 digitos; texto no numerico cuenta como 0 y no rompe la liga (issue #89).
--   * Limite de filas: 200, el mismo tope que aplicaba el cliente.
--
-- Orden de aplicacion: DESPUES de 20261130136000_liga_publica.sql. La vista
-- vieja se elimina aqui; el juego (PR de M9) ya no la lee.

drop view if exists public.liga_publica;

create or replace function public.rs_liga()
returns table (nombre text, liga int, wk int, wxp int, xp int, ok int, tot int)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(nullif(left(trim(j.usuario->>'name'), 40), ''), 'Estudiante') as nombre,
    coalesce(case when (j.usuario->>'liga') ~ '^-?[0-9]{1,9}$' then (j.usuario->>'liga')::int else 0 end, 0)  as liga,
    coalesce(case when (j.usuario->>'wk')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wk')::int   else 0 end, 0)  as wk,
    coalesce(case when (j.usuario->>'wxp')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wxp')::int  else 0 end, 0)  as wxp,
    coalesce(case when (j.usuario->>'xp')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'xp')::int   else 0 end, 0)  as xp,
    coalesce(case when (j.usuario->>'ok')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'ok')::int   else 0 end, 0)  as ok,
    coalesce(case when (j.usuario->>'tot')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'tot')::int  else 0 end, 0)  as tot
  from public.progreso p
  -- jsonb_each falla si 'users' no es un objeto (lo escribe el cliente): con
  -- un solo usuario que guarde una lista o un texto, la liga se caeria para
  -- todos. El case lo neutraliza.
  cross join lateral jsonb_each(case when jsonb_typeof(p.datos->'users') = 'object'
                                     then p.datos->'users' else '{}'::jsonb end) as j(clave, usuario)
  left join public.perfiles pf on pf.id = p.user_id
  where coalesce(pf.baneado, false) = false
  limit 200
$$;

-- Sin EXECUTE para public y anon (decision H4): sin sesion no hay liga.
revoke execute on function public.rs_liga() from public, anon;
grant execute on function public.rs_liga() to authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--   select count(*) from pg_proc
--     where oid = 'public.rs_liga()'::regprocedure;        -> 1
--   select count(*) from information_schema.views
--     where table_schema='public' and table_name='liga_publica';
--     -> 0 (la vista ya no existe; el linter deja de marcar el ERROR)
--   select prosrc from pg_proc where oid = 'public.rs_liga()'::regprocedure;
--     -> el cuerpo NO selecciona columnas de identificacion: solo las 7
--        de la liga (nombre visible, liga, semana y agregados)
--   Privilegios (decision H4):
--     select has_function_privilege('anon', 'public.rs_liga()', 'execute');
--     -> false
--     select has_function_privilege('authenticated', 'public.rs_liga()', 'execute');
--     -> true
--   Conversion segura y usuarios malformados NO rompen la liga:
--     select * from public.rs_liga();   -> consulta completa sin error
--   Baneados excluidos: los perfiles con baneado = true no aparecen.
--   Privacidad del nombre: la funcion NUNCA usa la columna de nombre de
--     perfiles (viene de split_part(email,'@',1)); ninguna fila puede coincidir
--     con la parte local de un correo (consulta con permisos del dueno):
--     select count(*) from public.rs_liga() l
--       join auth.users au on split_part(au.email, '@', 1) = l.nombre;
--       -> 0 filas (ningun nombre de la liga es la parte local de un correo)
--   Sin sesion (SQL Editor en modo anon o con jwt de anon):
--     select * from public.rs_liga();   -> permission denied
--   Limite: la funcion devuelve maximo 200 filas.
-- =====================================================================
