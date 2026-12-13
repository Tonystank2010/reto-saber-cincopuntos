-- =====================================================================
-- M16 (plan del 13 de diciembre de 2026) - PRUEBA PGTAP DE LA FRANJA liga
-- supabase/tests/push_franja_liga.sql
--
-- Que verifica (sobre 20261213100000_liga_fin_semana.sql, que redefine
-- public.rs_push_franja aceptando la franja "liga"):
--   1. La funcion existe y es SECURITY DEFINER (es el punto de entrada
--      del cron).
--   2. La search_path queda VACIA (correccion de la M13; se lee con
--      unnest(proconfig), porque proconfig es text[]).
--   3. La lista interna de franjas incluye "liga".
--   4. Una franja no valida lanza excepcion.
--   5. anon y authenticated no pueden ejecutarla (solo la llama pg_cron).
--
-- COMO CORRERLA (persona duena):
--   - UNICAMENTE contra Supabase local o una instancia desechable; NUNCA
--     contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/push_franja_liga.sql
--   - Requiere haber aplicado antes 20261211150000_push_cinco_avisos.sql,
--     20261212100000_push_franja_search_path.sql y
--     20261213100000_liga_fin_semana.sql (o al menos la ultima).
--   - No requiere pg_net ni el Vault: ninguna prueba invoca la funcion
--     con una franja valida (con franja invalida falla antes de tocar
--     red, y sin el secreto configurado la funcion retorna sin enviar).
--   - Resultado esperado: 7 pruebas, todas "ok". Todo se deshace al final.
-- =====================================================================

begin;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(7);

-- ---------------------------------------------------------------------
-- 1) La funcion existe y es SECURITY DEFINER
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('public.rs_push_franja(text)') is not null,
  'F1 existe public.rs_push_franja(text)');

select is(
  (select prosecdef from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  true,
  'F2 rs_push_franja es SECURITY DEFINER');

-- ---------------------------------------------------------------------
-- 2) La search_path queda vacia (correccion M13; unnest porque text[])
-- ---------------------------------------------------------------------
select is(
  (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  '',
  'F3 la search_path de rs_push_franja queda vacia');

-- ---------------------------------------------------------------------
-- 3) La whitelist incluye "liga" (en el cuerpo de la funcion)
-- ---------------------------------------------------------------------
select ok(
  (select position('liga' in prosrc) > 0 from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  'F4 la whitelist de franjas incluye "liga"');

-- ---------------------------------------------------------------------
-- 4) Una franja no valida falla (antes de tocar Vault ni red)
-- ---------------------------------------------------------------------
select throws_ok(
  $$select public.rs_push_franja('noexiste')$$,
  'P0001',
  'franja no valida: noexiste',
  'F5 una franja no valida lanza excepcion');

-- ---------------------------------------------------------------------
-- 5) Privilegios: solo pg_cron la ejecuta (postgres), no anon/authenticated
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.rs_push_franja(text)', 'execute'),
  'F6 anon no puede ejecutar rs_push_franja');

select ok(
  not has_function_privilege('authenticated', 'public.rs_push_franja(text)', 'execute'),
  'F7 authenticated no puede ejecutar rs_push_franja');

select * from finish();
rollback;
