-- =====================================================================
-- M10 (plan del 10 de diciembre de 2026) - PRUEBA PGTAP DE
-- definer_a_privado
-- supabase/tests/definer_a_privado.sql
--
-- Que verifica:
--   1. Las cuatro funciones existen (2 envoltorios public, 2 cuerpos en
--      privado) con la misma firma de siempre.
--   2. Los envoltorios publicos NO son security definer; los cuerpos de
--      privado SI, y tienen search_path vacio (nombres calificados).
--   3. anon no puede ejecutar NINGUNA de las cuatro; authenticated puede
--      ejecutar las cuatro.
--   4. Un estudiante con sesion sigue sumando puntos: rs_mi_plan()
--      devuelve su plan, rs_registrar_puntos suma el delta, reenviar la
--      misma operacion no suma de nuevo, delta invalido da error, y sin
--      sesion da 'No autenticado'.
--
-- COMO CORRERLA (persona duena):
--   - Ejecutar UNICAMENTE contra Supabase local o una instancia temporal
--     desechable; NUNCA contra produccion ni el SQL Editor de un
--     proyecto remoto:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/definer_a_privado.sql
--   - Requiere haber aplicado antes la migracion
--     20261210100000_definer_a_privado.sql (ademas del baseline y las
--     migraciones 137000, 133000 y 134000).
--   - Resultado esperado: 26 pruebas, todas "ok" (0 fallos).
-- =====================================================================

begin;
-- 20261211100000: el registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(26);

-- ---------------------------------------------------------------------
-- 0) EXISTENCIA Y DISENO
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('public.rs_mi_plan()') is not null,
  'D1 existe public.rs_mi_plan() (misma firma de siempre)');

select ok(
  to_regprocedure('public.rs_registrar_puntos(uuid, integer)') is not null,
  'D2 existe public.rs_registrar_puntos(uuid, integer)');

select ok(
  to_regprocedure('privado.rs_mi_plan_datos()') is not null,
  'D3 existe privado.rs_mi_plan_datos()');

select ok(
  to_regprocedure('privado.rs_registrar_puntos_datos(uuid, integer)') is not null,
  'D4 existe privado.rs_registrar_puntos_datos(uuid, integer)');

select ok(
  not (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rs_mi_plan'
  ),
  'D5 el envoltorio public.rs_mi_plan NO es security definer');

select ok(
  not (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rs_registrar_puntos'
  ),
  'D6 el envoltorio public.rs_registrar_puntos NO es security definer');

select ok(
  (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privado' and p.proname = 'rs_mi_plan_datos'
  ),
  'D7 privado.rs_mi_plan_datos SI es security definer');

select ok(
  (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privado' and p.proname = 'rs_registrar_puntos_datos'
  ),
  'D8 privado.rs_registrar_puntos_datos SI es security definer');

select is(
  (select proconfig from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'privado' and p.proname = 'rs_mi_plan_datos'),
  array['search_path=""']::text[],
  'D9 privado.rs_mi_plan_datos tiene search_path vacio');

select is(
  (select proconfig from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'privado' and p.proname = 'rs_registrar_puntos_datos'),
  array['search_path=""']::text[],
  'D10 privado.rs_registrar_puntos_datos tiene search_path vacio');

-- ---------------------------------------------------------------------
-- 1) PERMISOS: anon fuera de las cuatro, authenticated en todas
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.rs_mi_plan()', 'EXECUTE'),
  'D11 anon no puede ejecutar public.rs_mi_plan');

select ok(
  not has_function_privilege('anon', 'public.rs_registrar_puntos(uuid, integer)', 'EXECUTE'),
  'D12 anon no puede ejecutar public.rs_registrar_puntos');

select ok(
  not has_function_privilege('anon', 'privado.rs_mi_plan_datos()', 'EXECUTE'),
  'D13 anon no puede ejecutar privado.rs_mi_plan_datos');

select ok(
  not has_function_privilege('anon', 'privado.rs_registrar_puntos_datos(uuid, integer)', 'EXECUTE'),
  'D14 anon no puede ejecutar privado.rs_registrar_puntos_datos');

select ok(
  has_function_privilege('authenticated', 'public.rs_mi_plan()', 'EXECUTE'),
  'D15 authenticated puede ejecutar public.rs_mi_plan (el juego la usa con rpc)');

select ok(
  has_function_privilege('authenticated', 'public.rs_registrar_puntos(uuid, integer)', 'EXECUTE'),
  'D16 authenticated puede ejecutar public.rs_registrar_puntos (el juego la usa con rpc)');

select ok(
  has_function_privilege('authenticated', 'privado.rs_mi_plan_datos()', 'EXECUTE'),
  'D17 authenticated puede ejecutar privado.rs_mi_plan_datos (la llama el envoltorio invoker)');

select ok(
  has_function_privilege('authenticated', 'privado.rs_registrar_puntos_datos(uuid, integer)', 'EXECUTE'),
  'D18 authenticated puede ejecutar privado.rs_registrar_puntos_datos (la llama el envoltorio invoker)');

-- ---------------------------------------------------------------------
-- 2) FIXTURE: un estudiante (el trigger handle_new_user crea su perfil)
-- ---------------------------------------------------------------------
create temp table _fij on commit drop as
select '20000000-0000-4000-8000-000000000001'::uuid as uid, 'est-m10@rs-test.local' as email;

insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
select uid, email, 'x', now(), now(), now(), jsonb_build_object('nombre', email)
from _fij;

-- Puntos iniciales del estudiante (los captura postgres; la RLS de
-- perfiles todavia no filtra porque el rol activo es postgres).
create temp table _base on commit drop as
select coalesce(puntos, 0) as puntos from public.perfiles where id = (select uid from _fij);

-- La operacion de prueba (misma uuid para probar la idempotencia).
create temp table _ops on commit drop as
select gen_random_uuid() as op;

-- Permitir que los roles con sesion consulten las tablas temporales.
do $$
declare
  temp_schema text;
begin
  select nspname into strict temp_schema
  from pg_namespace
  where oid = pg_my_temp_schema();
  execute format('grant usage on schema %I to anon, authenticated, service_role', temp_schema);
end
$$;
grant select on _fij, _base, _ops to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3) ESTUDIANTE CON SESION: plan y suma de puntos intactos
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij), 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij), true);
select set_config('role', 'authenticated', true);

select is(
  public.rs_mi_plan(),
  'basico',
  'D19 un estudiante con sesion ve su plan basico por el envoltorio');

select is(
  public.rs_registrar_puntos((select op from _ops), 30),
  (select puntos::integer from _base) + 30,
  'D20 un estudiante con sesion suma 30 puntos');

select is(
  public.rs_registrar_puntos((select op from _ops), 30),
  (select puntos::integer from _base) + 30,
  'D21 reenviar la misma operacion NO suma de nuevo (idempotente)');

select throws_ok(
  'select public.rs_registrar_puntos(gen_random_uuid(), 600)',
  'P0001', 'Delta invalido',
  'D22 un delta fuera de 1..500 sigue rechazandose');

select throws_ok(
  'select public.rs_registrar_puntos(null, 30)',
  'P0001', 'Operacion invalida',
  'D22b una operacion nula sigue rechazandose (como el hotfix en produccion)');

select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '', true);

select throws_ok(
  'select public.rs_registrar_puntos(gen_random_uuid(), 30)',
  'P0001', 'No autenticado',
  'D23 sin sesion sigue rechazandose');

-- Volver a la sesion del estudiante para las comprobaciones finales.
select set_config('request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij), 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij), true);

select is(
  (select puntos from public.perfiles where id = (select uid from _fij)),
  (select puntos from _base) + 30,
  'D24 el perfil del estudiante quedo exactamente con 30 puntos mas');

select is(
  (select count(*) from public.rs_ops_puntos where usuario = (select uid from _fij)),
  1::bigint,
  'D25 la operacion quedo registrada una sola vez en rs_ops_puntos');

select * from finish();
rollback;
