-- =====================================================================
-- M15 (plan del 13 de diciembre de 2026) - PRUEBA PGTAP DE LA TABLA retos
-- supabase/tests/retos.sql
--
-- Que verifica (sobre 20261214100000_retos.sql):
--   1. La tabla public.retos existe, con RLS activado y sus 3 CHECK.
--   2. Las 3 politicas RLS existen, son para authenticated y comparan
--      con (select auth.uid()).
--   3. anon no ve ninguna fila y privado.rs_limpiar_retos() no es
--      ejecutable por anon ni authenticated.
--   4. Como authenticated: A puede crear un reto donde el reta, no puede
--      crear uno donde rete otro a nombre de terceros, ve su reto y un
--      tercero no lo ve.
--   5. Limpieza: un pendiente vencido queda 'caducado' y un terminado
--      con mas de 24 horas se borra.
--
-- COMO CORRERLA (persona duena):
--   - UNICAMENTE contra Supabase local o una instancia desechable; NUNCA
--     contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/retos.sql
--   - Requiere haber aplicado antes TODAS las migraciones de
--     supabase/migrations/ en orden (incluida la 20261214100000).
--   - Resultado esperado: 19 pruebas, todas "ok". Todo se deshace al final.
-- =====================================================================

begin;
-- El registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(19);

-- ---------------------------------------------------------------------
-- 0) ESTRUCTURA
-- ---------------------------------------------------------------------
select ok(
  to_regclass('public.retos') is not null,
  'R1 existe la tabla public.retos');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.retos'::regclass),
  'R2 RLS activado en public.retos');

select is(
  (select count(*) from pg_constraint
    where conrelid = 'public.retos'::regclass
      and conname in ('retos_estado_check', 'retos_codigo_check', 'retos_participantes_check')),
  3::bigint,
  'R3 los tres CHECK (estado, codigo, participantes) existen');

select is(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos'
      and cmd in ('SELECT', 'INSERT', 'UPDATE')
      and roles::text like '%authenticated%'),
  3::bigint,
  'R4 las 3 politicas existen y son para authenticated');

select ok(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos'
      and (coalesce(pg_get_expr(qual, polrelid), '') || ' ' ||
           coalesce(pg_get_expr(with_check, polrelid), '')) like '%(select auth.uid())%') = 3,
  'R5 las politicas comparan con (select auth.uid())');

select is(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos' and cmd = 'DELETE'),
  0::bigint,
  'R6 nadie borra retos desde la API (sin politica DELETE)');

-- ---------------------------------------------------------------------
-- 1) FUNCION DE LIMPIEZA
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('privado.rs_limpiar_retos()') is not null,
  'R7 existe privado.rs_limpiar_retos()');

select is(
  (select prosecdef from pg_proc
    where proname = 'rs_limpiar_retos' and pronamespace = 'privado'::regnamespace),
  true,
  'R8 privado.rs_limpiar_retos es SECURITY DEFINER');

select is(
  (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
    where proname = 'rs_limpiar_retos' and pronamespace = 'privado'::regnamespace),
  '',
  'R9 la search_path de privado.rs_limpiar_retos queda vacia');

select ok(
  not has_function_privilege('anon', 'privado.rs_limpiar_retos()', 'execute'),
  'R10 anon no puede ejecutar privado.rs_limpiar_retos');

select ok(
  not has_function_privilege('authenticated', 'privado.rs_limpiar_retos()', 'execute'),
  'R11 authenticated no puede ejecutar privado.rs_limpiar_retos');

-- ---------------------------------------------------------------------
-- 2) FIXTURES Y RLS COMO authenticated
--    A reta a B; C es un tercero ajeno al reto.
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000d0001', 'retador@ejemplo.test',  '{"nombre":"Retador","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000d0002', 'retado@ejemplo.test',   '{"nombre":"Retado","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000d0003', 'tercero@ejemplo.test',  '{"nombre":"Tercero","grado":"11"}');

-- anon no ve nada (RLS sin politica para anon)
select set_config('role', 'anon', true);
select is(
  (select count(*) from public.retos),
  0::bigint,
  'R12 anon no ve ningun reto');
reset role;

-- A (retador) crea un reto contra B: permitido
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0001', true);
select set_config('role', 'authenticated', true);

select lives_ok(
  $$insert into public.retos (retador, retado, codigo)
      values ('00000000-0000-0000-0000-0000000d0001',
              '00000000-0000-0000-0000-0000000d0002', 'rs63test01')$$,
  'R13 A puede crear un reto donde el reta');

-- A no puede crear un reto a nombre de otro retador
select throws_ok(
  $$insert into public.retos (retador, retado, codigo)
      values ('00000000-0000-0000-0000-0000000d0002',
              '00000000-0000-0000-0000-0000000d0003', 'rs63test02')$$,
  '42501', null,
  'R14 A no puede crear un reto con otro retador (RLS con with check)');

-- B no puede ser retado y retador a la vez
select throws_ok(
  $$insert into public.retos (retador, retado, codigo)
      values ('00000000-0000-0000-0000-0000000d0001',
              '00000000-0000-0000-0000-0000000d0001', 'rs63test03')$$,
  '23514', null,
  'R15 no se puede retar a uno mismo (CHECK retos_participantes)');

-- A ve su reto; el tercero no lo ve
select is(
  (select count(*) from public.retos where codigo = 'rs63test01'),
  1::bigint,
  'R16 A ve el reto que creo');

reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0003","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0003', true);
select set_config('role', 'authenticated', true);

select is(
  (select count(*) from public.retos where codigo = 'rs63test01'),
  0::bigint,
  'R17 un tercero no ve el reto ajeno');
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------
-- 3) LIMPIEZA DE RETOS VENCIDOS (como postgres, la funcion es definer)
-- ---------------------------------------------------------------------
update public.retos
   set vence = now() - interval '1 minute'
 where codigo = 'rs63test01';

insert into public.retos (retador, retado, codigo, estado, respondido, creado) values
  ('00000000-0000-0000-0000-0000000d0001', '00000000-0000-0000-0000-0000000d0002',
   'rs63viejo', 'rechazado', now() - interval '2 days', now() - interval '2 days');

select privado.rs_limpiar_retos();

select is(
  (select estado from public.retos where codigo = 'rs63test01'),
  'caducado',
  'R18 un pendiente vencido queda caducado');

select is(
  (select count(*) from public.retos where codigo = 'rs63viejo'),
  0::bigint,
  'R19 un terminado con mas de 24 horas se borra');

select * from finish();
rollback;
