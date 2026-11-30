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
