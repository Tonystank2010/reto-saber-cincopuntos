-- Reto 5aber · Cinco Puntos — Ligas y duelos con personas reales (v41, M2 y M9).
-- Ejecutar en el SQL Editor de Supabase DESPUES de progreso.sql.
-- M9: la liga ya NO es una vista SECURITY DEFINER (el linter la marcaba ERROR).
-- La lectura protegida es privado.rs_liga_datos() (esquema no expuesto por
-- PostgREST) y el juego llama al envoltorio public.rs_liga() (SECURITY INVOKER)
-- con rpc('rs_liga'). Expone SOLO nombre visible, liga, semana y XP/aciertos
-- agregados: nunca user_id, correos, respuestas ni historiales.
-- La version migrada esta en supabase/migrations/20261204100000_liga_funcion.sql.
--
-- DECISION H4 (del dueno): la liga solo es visible para usuarios con sesion.

drop view if exists public.liga_publica;

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- PRIVACIDAD DEL NOMBRE: perfiles.nombre viene de split_part(email,'@',1);
-- mostrarlo expondria la parte local del correo de cada persona. El nombre
-- visible es el que el jugador eligio (datos->'users'->clave->>'name'),
-- recortado a 40 caracteres. El join a perfiles SOLO excluye baneados.
--
-- Conversion segura del jsonb del cliente: solo castea enteros de hasta 9
-- digitos; texto no numerico cuenta como 0 y no rompe la liga (issue #89).
create or replace function privado.rs_liga_datos()
returns table (nombre text, liga integer, wk integer, wxp integer, xp integer, ok integer, tot integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(nullif(left(trim(j.usuario->>'name'), 40), ''), 'Estudiante') as nombre,
    coalesce(case when (j.usuario->>'liga') ~ '^-?[0-9]{1,9}$' then (j.usuario->>'liga')::int else 0 end, 0) as liga,
    coalesce(case when (j.usuario->>'wk')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wk')::int   else 0 end, 0) as wk,
    coalesce(case when (j.usuario->>'wxp')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wxp')::int  else 0 end, 0) as wxp,
    coalesce(case when (j.usuario->>'xp')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'xp')::int   else 0 end, 0) as xp,
    coalesce(case when (j.usuario->>'ok')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'ok')::int   else 0 end, 0) as ok,
    coalesce(case when (j.usuario->>'tot')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'tot')::int  else 0 end, 0) as tot
  from public.progreso p
  -- jsonb_each falla si 'users' no es un objeto (lo escribe el cliente): con un
  -- solo usuario que guarde una lista o un texto, la liga se caeria para todos.
  cross join lateral jsonb_each(case when jsonb_typeof(p.datos->'users') = 'object'
                                     then p.datos->'users' else '{}'::jsonb end) as j(clave, usuario)
  left join public.perfiles pf on pf.id = p.user_id
  where coalesce(pf.baneado, false) = false
  order by wk desc, wxp desc
  limit 500;
$$;

revoke all on function privado.rs_liga_datos() from public, anon;
grant execute on function privado.rs_liga_datos() to authenticated;

create or replace function public.rs_liga()
returns table (nombre text, liga integer, wk integer, wxp integer, xp integer, ok integer, tot integer)
language sql
stable
security invoker
set search_path = public
as $$
  select * from privado.rs_liga_datos();
$$;

revoke all on function public.rs_liga() from public, anon, authenticated;
grant execute on function public.rs_liga() to authenticated;
