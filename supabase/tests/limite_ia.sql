-- =====================================================================
-- M18 (plan del 13 de diciembre de 2026) - PRUEBA PGTAP DEL LIMITE IA
-- supabase/tests/limite_ia.sql
--
-- Que verifica (sobre 20261214110000_limite_ia.sql):
--   1. La tabla public.uso_ia existe, con RLS activado, PK (usuario,
--      dia) y CHECK de conteo, SIN politicas para clientes y sin
--      privilegios de tabla para anon ni authenticated.
--   2. privado.rs_ia_usar existe, es SECURITY DEFINER con search_path
--      vacia; public.rs_ia_usar existe y NO es definer; ambos con
--      EXECUTE solo para service_role.
--   3. Funcional (como service_role): con limite 2, el usuario A recibe
--      true, true y luego false; el conteo queda en 3; el usuario B
--      tiene su propio cupo independiente.
--   4. Como authenticated: llamar la funcion o leer la tabla falla
--      (permission denied, 42501).
--
-- COMO CORRERLA (persona duena):
--   - UNICAMENTE contra Supabase local o una instancia desechable; NUNCA
--     contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/limite_ia.sql
--   - Requiere haber aplicado antes TODAS las migraciones de
--     supabase/migrations/ en orden (incluida la 20261214110000).
--   - Resultado esperado: 23 pruebas, todas "ok". Todo se deshace al
--     final (rollback).
-- =====================================================================

begin;
-- El registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(23);

-- ---------------------------------------------------------------------
-- 0) ESTRUCTURA Y DISENO
-- ---------------------------------------------------------------------
select ok(
  to_regclass('public.uso_ia') is not null,
  'L1 existe la tabla public.uso_ia');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.uso_ia'::regclass),
  'L2 RLS activado en public.uso_ia');

select is(
  (select count(*) from pg_constraint
    where conrelid = 'public.uso_ia'::regclass
      and conname in ('uso_ia_pkey', 'uso_ia_conteo_check')),
  2::bigint,
  'L3 la PK (usuario, dia) y el CHECK de conteo existen');

select is(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'uso_ia'),
  0::bigint,
  'L4 sin politicas RLS para clientes (lectura y escritura prohibidas)');

select ok(
  not has_table_privilege('anon', 'public.uso_ia', 'select, insert, update, delete'),
  'L5 anon no tiene privilegios sobre uso_ia');

select ok(
  not has_table_privilege('authenticated', 'public.uso_ia', 'select, insert, update, delete'),
  'L6 authenticated no tiene privilegios sobre uso_ia');

-- ---------------------------------------------------------------------
-- 1) FUNCIONES
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('privado.rs_ia_usar(uuid, integer)') is not null,
  'L7 existe privado.rs_ia_usar(uuid, integer)');

select ok(
  to_regprocedure('public.rs_ia_usar(uuid, integer)') is not null,
  'L8 existe el envoltorio public.rs_ia_usar(uuid, integer)');

select is(
  (select prosecdef from pg_proc
    where proname = 'rs_ia_usar' and pronamespace = 'privado'::regnamespace),
  true,
  'L9 privado.rs_ia_usar es SECURITY DEFINER');

select is(
  (select prosecdef from pg_proc
    where proname = 'rs_ia_usar' and pronamespace = 'public'::regnamespace),
  false,
  'L10 el envoltorio public.rs_ia_usar NO es definer');

select is(
  (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
    where proname = 'rs_ia_usar' and pronamespace = 'privado'::regnamespace),
  '',
  'L11 la search_path de privado.rs_ia_usar queda vacia');

select ok(
  not has_function_privilege('anon', 'public.rs_ia_usar(uuid, integer)', 'execute'),
  'L12 anon no puede ejecutar el envoltorio');

select ok(
  not has_function_privilege('authenticated', 'public.rs_ia_usar(uuid, integer)', 'execute'),
  'L13 authenticated no puede ejecutar el envoltorio');

select ok(
  has_function_privilege('service_role', 'public.rs_ia_usar(uuid, integer)', 'execute')
  and has_function_privilege('service_role', 'privado.rs_ia_usar(uuid, integer)', 'execute'),
  'L14 service_role puede ejecutar el envoltorio y el cuerpo');

-- ---------------------------------------------------------------------
-- 2) FUNCIONAL (como service_role, igual que el servidor de Vercel)
--    A con limite 2; B con el limite por defecto (20).
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000e0001', 'iauno@ejemplo.test',  '{"nombre":"Usuario A"}'),
  ('00000000-0000-0000-0000-0000000e0002', 'iados@ejemplo.test',  '{"nombre":"Usuario B"}');

select set_config('role', 'service_role', true);

select is(
  privado.rs_ia_usar('00000000-0000-0000-0000-0000000e0001'::uuid, 2),
  true,
  'F1 primera consulta de A con limite 2: queda cupo');

select is(
  privado.rs_ia_usar('00000000-0000-0000-0000-0000000e0001'::uuid, 2),
  true,
  'F2 segunda consulta de A: todavia queda cupo');

select is(
  privado.rs_ia_usar('00000000-0000-0000-0000-0000000e0001'::uuid, 2),
  false,
  'F3 tercera consulta de A: ya no queda cupo (limite diario)');

select is(
  (select conteo::bigint from public.uso_ia
    where usuario = '00000000-0000-0000-0000-0000000e0001'::uuid
      and dia = (now() at time zone 'America/Bogota')::date),
  3::bigint,
  'F4 el conteo de A del dia queda en 3');

select is(
  privado.rs_ia_usar('00000000-0000-0000-0000-0000000e0002'::uuid, 20),
  true,
  'F5 el usuario B tiene su propio cupo independiente');

-- ---------------------------------------------------------------------
-- 3) EL CLIENTE NO PUEDE (authenticated)
-- ---------------------------------------------------------------------
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000e0001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0001', true);

select throws_ok(
  $$select public.rs_ia_usar('00000000-0000-0000-0000-0000000e0001'::uuid, 20)$$,
  '42501', null,
  'F6 authenticated no puede ejecutar public.rs_ia_usar (solo service_role)');

select throws_ok(
  $$select count(*) from public.uso_ia$$,
  '42501', null,
  'F7 authenticated no puede leer uso_ia (sin privilegios de tabla)');

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------
-- LIMITE FUERA DE RANGO (defensa del cuerpo, como postgres/definer)
-- ---------------------------------------------------------------------
select throws_ok(
  $$select privado.rs_ia_usar('00000000-0000-0000-0000-0000000e0001'::uuid, 0)$$,
  'P0001', 'limite fuera de rango (1 a 200)',
  'F8 un limite de 0 se rechaza');

select throws_ok(
  $$select privado.rs_ia_usar(null, 20)$$,
  'P0001', 'usuario requerido',
  'F9 sin usuario se rechaza');

select * from finish();
rollback;
