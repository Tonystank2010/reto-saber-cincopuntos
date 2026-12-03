-- Reto 5aber · Cinco Puntos — Ligas y duelos con personas reales (v41, M2 + M9).
-- Ejecutar en el SQL Editor de Supabase DESPUES de progreso.sql.
-- La liga ya NO es una vista SECURITY DEFINER (el linter la marcaba ERROR):
-- es la funcion public.rs_liga(), que devuelve SOLO lo minimo para las ligas
-- y duelos (nombre visible, liga, semana y XP/aciertos agregados). No expone
-- user_id, correos, respuestas ni historiales.
--
-- DECISION H4 (del dueno): la liga solo es visible para usuarios con sesion.
-- La funcion omite RLS por diseno: las ligas exigen leer el minimo de otras
-- cuentas, y la alternativa (politica de lectura de progreso ajeno) expondria
-- el jsonb `datos` completo. Sin EXECUTE para public y anon; el juego la llama
-- con rpc('rs_liga') ya autenticado.
-- La migracion versionada esta en supabase/migrations/20261204100000_liga_funcion.sql.

drop view if exists public.liga_publica;

-- PRIVACIDAD DEL NOMBRE: el nombre de perfiles lo llena handle_new_user() con
-- split_part(email,'@',1); mostrarlo expondria la parte local del correo de
-- cada persona. El nombre visible es el que el jugador eligio
-- (datos->'users'->clave->>'name'), recortado a 40 caracteres; sin nombre
-- elegido se muestra "Estudiante". El join a perfiles SOLO excluye baneados.
--
-- Conversion segura del jsonb del cliente: solo castea enteros de hasta 9
-- digitos; texto no numerico cuenta como 0 y no rompe la liga (issue #89).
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
