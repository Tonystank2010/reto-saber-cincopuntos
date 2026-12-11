-- =====================================================================
-- Senales del piloto (plan del 10 de diciembre de 2026) - PRUEBA PGTAP
-- supabase/tests/senales_piloto.sql
--
-- Que verifica:
--   1. Las funciones existen (public.rs_senales, privado.rs_senales_datos).
--   2. El envoltorio publico NO es security definer; el de privado SI.
--   3. Las columnas devueltas son solo agregados por dia (dia,
--      personas_activas, respuestas, regresos, personas_ayer): nunca
--      ids, correos ni nombres.
--   4. anon no puede ejecutar ninguna de las dos; authenticated si puede
--      llamarlas (el control por plan lo hace el cuerpo).
--   5. authenticated SIN plan desarrollador recibe error.
--   6. Con plan desarrollador y fixtures de 3 personas (A activa hoy y
--      ayer, B solo hoy, C solo ayer): hoy hay 2 personas activas, 3
--      respuestas, 1 regreso y 2 personas el dia anterior; ayer hubo 2
--      personas activas, 2 respuestas y 0 regresos.
--
-- COMO CORRERLA (persona duena):
--   - Ejecutar UNICAMENTE contra Supabase local o instancia temporal
--     desechable; NUNCA contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/senales_piloto.sql
--   - Requiere haber aplicado antes la migracion
--     20261210130000_senales_piloto.sql y que exista public.rs_ops_puntos
--     (hotfix 20261130 / migracion 20261130137000).
--   - Resultado esperado: 17 pruebas, todas "ok" (0 fallos).
-- =====================================================================

begin;
-- 20261211100000: el registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(17);

-- ---------------------------------------------------------------------
-- 0) EXISTENCIA Y DISENO
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('public.rs_senales(integer)') is not null
  or to_regprocedure('public.rs_senales()') is not null,
  'S1 existe public.rs_senales');

select ok(
  to_regprocedure('privado.rs_senales_datos(integer)') is not null
  or to_regprocedure('privado.rs_senales_datos()') is not null,
  'S2 existe privado.rs_senales_datos');

select ok(
  not (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rs_senales'
  ),
  'S3 el envoltorio publico NO es security definer');

select ok(
  (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privado' and p.proname = 'rs_senales_datos'
  ),
  'S4 la funcion de privado SI es security definer');

select is(
  (select proargnames from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'rs_senales'),
  '{p_dias,dia,personas_activas,respuestas,regresos,personas_ayer}'::text[],
  'S5 el resultado solo tiene agregados por dia (sin ids, correos ni nombres)');

-- ---------------------------------------------------------------------
-- 1) PERMISOS
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.rs_senales(integer)', 'EXECUTE'),
  'S6 anon no puede ejecutar public.rs_senales');

select ok(
  not has_function_privilege('anon', 'privado.rs_senales_datos(integer)', 'EXECUTE'),
  'S7 anon no puede ejecutar privado.rs_senales_datos');

select ok(
  has_function_privilege('authenticated', 'public.rs_senales(integer)', 'EXECUTE'),
  'S8 authenticated puede llamar public.rs_senales (el cuerpo controla el plan)');

select ok(
  has_function_privilege('authenticated', 'privado.rs_senales_datos(integer)', 'EXECUTE'),
  'S9 authenticated puede ejecutar privado.rs_senales_datos (la llama el envoltorio)');

-- ---------------------------------------------------------------------
-- 2) FIXTURES: 3 personas + 1 desarrollador
--    A activa hoy y ayer; B solo hoy; C solo ayer.
-- ---------------------------------------------------------------------
create temp table _fij on commit drop as
select '30000000-0000-4000-8000-000000000001'::uuid as uid, 'sen-a@rs-test.local' as email
union all select '30000000-0000-4000-8000-000000000002'::uuid, 'sen-b@rs-test.local'
union all select '30000000-0000-4000-8000-000000000003'::uuid, 'sen-c@rs-test.local'
union all select '30000000-0000-4000-8000-000000000004'::uuid, 'sen-dev@rs-test.local';

insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
select uid, email, 'x', now(), now(), now(), jsonb_build_object('nombre', email)
from _fij;

-- El trigger rs_tope_desarrollador_trg solo deja el plan desarrollador a
-- la cuenta del Vault: se desactiva dentro de la transaccion para fijarlo
-- en el fixture (restaurado al final por el rollback).
alter table public.perfiles disable trigger rs_tope_desarrollador_trg;
update public.perfiles set plan = 'desarrollador' where id = (select uid from _fij where email = 'sen-dev@rs-test.local');
alter table public.perfiles enable trigger rs_tope_desarrollador_trg;

-- Operaciones de puntos: una fila por respuesta puntuable.
--   hoy:   A x2, B x1  -> 2 personas, 3 respuestas
--   ayer:  A x1, C x1  -> 2 personas, 2 respuestas
--   regreso (hoy): solo A (activa hoy y ayer); personas_ayer = 2
insert into public.rs_ops_puntos (op, usuario, creado)
select gen_random_uuid(), uid, now()
from _fij where email = 'sen-a@rs-test.local';
insert into public.rs_ops_puntos (op, usuario, creado)
select gen_random_uuid(), uid, now()
from _fij where email = 'sen-a@rs-test.local';
insert into public.rs_ops_puntos (op, usuario, creado)
select gen_random_uuid(), uid, now()
from _fij where email = 'sen-b@rs-test.local';
insert into public.rs_ops_puntos (op, usuario, creado)
select gen_random_uuid(), uid, now() - interval '1 day'
from _fij where email = 'sen-a@rs-test.local';
insert into public.rs_ops_puntos (op, usuario, creado)
select gen_random_uuid(), uid, now() - interval '1 day'
from _fij where email = 'sen-c@rs-test.local';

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
grant select on _fij to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3) SIN PLAN DESARROLLADOR: rechazo
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'sen-a@rs-test.local'), 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'sen-a@rs-test.local'), true);
select set_config('role', 'authenticated', true);

select throws_ok(
  'select * from public.rs_senales(7)',
  'P0001', 'Las senales del piloto solo puede consultarlas el rol desarrollador.',
  'S10 un authenticated sin plan desarrollador recibe error');

-- ---------------------------------------------------------------------
-- 4) CON PLAN DESARROLLADOR: conteos exactos de los fixtures
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'sen-dev@rs-test.local'), 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'sen-dev@rs-test.local'), true);

select is(
  (select personas_activas from public.rs_senales(7) where dia = current_date),
  2::bigint,
  'S11 hoy: 2 personas activas (A y B)');

select is(
  (select respuestas from public.rs_senales(7) where dia = current_date),
  3::bigint,
  'S12 hoy: 3 respuestas (2 de A y 1 de B)');

select is(
  (select regresos from public.rs_senales(7) where dia = current_date),
  1::bigint,
  'S13 hoy: 1 regreso (solo A estuvo activa ayer y hoy)');

select is(
  (select personas_ayer from public.rs_senales(7) where dia = current_date),
  2::bigint,
  'S14 hoy: 2 personas activas el dia anterior (A y C)');

select is(
  (select personas_activas from public.rs_senales(7) where dia = (now() - interval '1 day')::date),
  2::bigint,
  'S15 ayer: 2 personas activas (A y C)');

select is(
  (select respuestas from public.rs_senales(7) where dia = (now() - interval '1 day')::date),
  2::bigint,
  'S16 ayer: 2 respuestas');

select is(
  (select regresos from public.rs_senales(7) where dia = (now() - interval '1 day')::date),
  0::bigint,
  'S17 ayer: 0 regresos (nadie estuvo activo el antier)');

select * from finish();
rollback;
