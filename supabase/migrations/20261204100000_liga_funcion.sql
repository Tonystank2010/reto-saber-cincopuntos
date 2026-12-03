-- M9 (plan de agentes, PLAN-SEMANAS-2026-12.md semana 2) - liga sin vista
-- SECURITY DEFINER. Reemplaza public.liga_publica (migracion 20261130136000)
-- por la funcion public.rs_liga(), que el juego consulta con rpc('rs_liga').
--
-- Opcion elegida y por que (se pide justificar en el PR):
--   FUNCION SECURITY DEFINER en el esquema privado (NO expuesto por PostgREST)
--   con un envoltorio publico SECURITY INVOKER. Razones:
--   * La vista security definer era un ERROR del linter (security_definer_view)
--     y las vistas no pueden fijar search_path ni restringir por rol en su
--     definicion tan finamente como una funcion.
--   * security invoker puro no sirve: la politica RLS de progreso reduce la
--     lectura a la fila propia y la liga quedaria vacia (mismo motivo por el
--     que M2 descarto la politica de lectura de progreso ajeno, que expondria
--     el jsonb datos completo).
--   * El envoltorio publico es SECURITY INVOKER (no definer), asi el linter de
--     seguridad no suma un nuevo aviso de "SECURITY DEFINER ejecutable por
--     authenticated". La lectura protegida ocurre dentro de privado, que
--     PostgREST no expone (M4 ya concede a authenticated USAGE en privado y
--     EXECUTE sobre sus funciones porque las politicas RLS las llaman).
--   * Privacidad: mismas 7 columnas de la vista (nombre visible elegido por el
--     jugador recortado a 40, liga, wk, wxp, xp, ok, tot). Nunca user_id,
--     correos, respuestas ni historiales. Se excluyen baneados.
--
-- ORDEN DE APLICACION (importante): desplegar primero el juego con rpc('rs_liga')
-- y aplicar esta migracion despues. El juego viejo ante el error de rpc cae a
-- la liga de practica con bots (C6), asi que cualquiera de los dos ordenes no
-- deja rota la pantalla; con este orden nunca se consulta un objeto que no
-- existe todavia.

-- ---------------------------------------------------------------------
-- PRECONDICIONES (regla 2: fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.progreso') is null then
    raise exception 'PRECONDICION: no existe public.progreso; aplicar el baseline 20261130130000 primero.';
  end if;
  if to_regclass('public.perfiles') is null then
    raise exception 'PRECONDICION: no existe public.perfiles; aplicar el baseline 20261130130000 primero.';
  end if;
  if to_regclass('public.liga_publica') is null then
    raise exception 'PRECONDICION: no existe la vista public.liga_publica (migracion 20261130136000). Estado inesperado: revisar antes de migrar.';
  end if;
  if not exists (
    select 1 from pg_namespace n
    where n.nspname = 'privado'
      and has_schema_privilege('authenticated', n.oid, 'USAGE')
  ) then
    raise exception 'PRECONDICION: el esquema privado no existe o authenticated no tiene USAGE (migracion 20261130134000).';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1) FUNCION INTERNA: la lectura protegida, en el esquema no expuesto.
--    Misma logica de la vista 20261130136000 (casts tolerantes al jsonb
--    escrito por el cliente, issue #89 punto 4) mas un orden estable y un tope de filas.
-- ---------------------------------------------------------------------
create or replace function privado.rs_liga_datos()
returns table (nombre text, liga integer, wk integer, wxp integer, xp integer, ok integer, tot integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(nullif(left(trim(j.usuario->>'name'), 40), ''), 'Estudiante')  as nombre,
    coalesce(case when (j.usuario->>'liga') ~ '^-?[0-9]{1,9}$' then (j.usuario->>'liga')::int else 0 end, 0) as liga,
    coalesce(case when (j.usuario->>'wk')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wk')::int   else 0 end, 0) as wk,
    coalesce(case when (j.usuario->>'wxp')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'wxp')::int  else 0 end, 0) as wxp,
    coalesce(case when (j.usuario->>'xp')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'xp')::int   else 0 end, 0) as xp,
    coalesce(case when (j.usuario->>'ok')   ~ '^-?[0-9]{1,9}$' then (j.usuario->>'ok')::int   else 0 end, 0) as ok,
    coalesce(case when (j.usuario->>'tot')  ~ '^-?[0-9]{1,9}$' then (j.usuario->>'tot')::int  else 0 end, 0) as tot
  from public.progreso p
  cross join lateral jsonb_each(case when jsonb_typeof(p.datos->'users') = 'object'
                                     then p.datos->'users' else '{}'::jsonb end) as j(clave, usuario)
  left join public.perfiles pf on pf.id = p.user_id
  where coalesce(pf.baneado, false) = false
  -- Orden antes del tope: sin el, con mas de 500 jugadores la liga mostraria
  -- un subconjunto arbitrario. Primero la semana mas reciente y mas XP semanal.
  order by wk desc, wxp desc
  limit 500;
$$;

-- EXECUTE explicito (el default privileges de M4 ya lo concede a
-- authenticated; se repite aqui para que la migracion no dependa del orden).
revoke all on function privado.rs_liga_datos() from public, anon;
grant execute on function privado.rs_liga_datos() to authenticated;

-- ---------------------------------------------------------------------
-- 2) ENVOLTORIO PUBLICO: security invoker, solo authenticated.
-- ---------------------------------------------------------------------
create or replace function public.rs_liga()
returns table (nombre text, liga integer, wk integer, wxp integer, xp integer, ok integer, tot integer)
language sql
stable
security invoker
set search_path = public
as $$
  select * from privado.rs_liga_datos();
$$;

-- La vista nueva hereda concesiones antiguas si se reejecuta: partir de cero.
revoke all on function public.rs_liga() from public, anon, authenticated;
grant execute on function public.rs_liga() to authenticated;

-- ---------------------------------------------------------------------
-- 3) RETIRAR LA VISTA (ya nadie la consulta: el juego usa rpc('rs_liga'))
-- ---------------------------------------------------------------------
drop view public.liga_publica;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor, DESPUES de aplicar:
--
--   1. La vista ya no existe:
--        select to_regclass('public.liga_publica');
--          -> NULL
--
--   2. La funcion existe y sus columnas son exactamente las 7 permitidas:
--        select proargnames from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--         where n.nspname = 'public' and p.proname = 'rs_liga';
--          -> {nombre,liga,wk,wxp,xp,ok,tot}
--
--   3. Permisos: anon sin EXECUTE, authenticated con EXECUTE (privacidad H4):
--        select has_function_privilege('anon',         'public.rs_liga()', 'EXECUTE'); -> f
--        select has_function_privilege('authenticated','public.rs_liga()', 'EXECUTE'); -> t
--
--   4. Resultado de la llamada con sesion:
--        select * from rs_liga() limit 5;
--          -> filas con nombre visible, liga, semana y agregados; nunca user_id
--     Sin sesion (anon), la RPC debe responder error de permisos:
--        select has_function_privilege('anon', 'public.rs_liga()', 'EXECUTE'); -> f
--
--   5. El envoltorio NO es security definer (el linter no debe marcarlo):
--        select prosecdef from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--         where n.nspname = 'public' and p.proname = 'rs_liga';
--          -> f
--     Y el linter de seguridad ya no reporta security_definer_view.
-- =====================================================================
