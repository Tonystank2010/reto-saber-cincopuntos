-- Reto Saber · Cinco Puntos — Ligas y duelos con personas reales (v41, actualizada por M2).
-- Ejecutar en el SQL Editor de Supabase DESPUES de progreso.sql.
-- Crea la vista liga_publica: expone SOLO lo minimo para las ligas y duelos
-- (nombre visible, liga, semana y XP/aciertos agregados). No expone user_id,
-- correos, respuestas ni historiales.
--
-- DECISION H4 (del dueno): la liga solo es visible para usuarios con sesion.
-- La vista omite RLS por diseno (justificacion del aviso security_definer_view):
-- las ligas exigen leer el minimo de otras cuentas, y la alternativa
-- (politica de lectura de progreso ajeno) expondria el jsonb `datos` completo.
-- La version migrada esta en supabase/migrations/20261130136000_liga_publica.sql.

drop view if exists public.liga_publica;

-- PRIVACIDAD DEL NOMBRE: perfiles.nombre viene de split_part(email,'@',1);
-- mostrarlo expondria la parte local del correo de cada persona. El nombre
-- visible es el que el jugador eligio (datos->'users'->clave->>'name'),
-- recortado a 40 caracteres. El join a perfiles SOLO excluye baneados.
--
-- Conversion segura del jsonb del cliente: solo castea enteros de hasta 9
-- digitos; texto no numerico cuenta como 0 y no rompe la vista (issue #89).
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

revoke all on public.liga_publica from anon, authenticated;
grant select on public.liga_publica to authenticated;
