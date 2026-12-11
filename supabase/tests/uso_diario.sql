-- =====================================================================
-- T6 (plan del 4/5 de diciembre) - PRUEBA PGTAP DE LA VISTA DE USO
-- supabase/tests/uso_diario.sql
--
-- Que verifica:
--   1. Las funciones existen (public.rs_uso_diario, privado.rs_uso_diario_datos).
--   2. El envoltorio publico NO es security definer.
--   3. anon no puede ejecutar el envoltorio; authenticated si (la llamada;
--      el control por plan lo hace el cuerpo).
--   4. authenticated SIN plan desarrollador recibe error al llamarla.
--   5. Con plan desarrollador devuelve solo (dia, personas_activas,
--      respuestas) y los numeros coinciden con los fixtures.
--
-- COMO CORRERLA (persona duena):
--   - Ejecutar UNICAMENTE contra Supabase local o instancia temporal
--     desechable; NUNCA contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/uso_diario.sql
--   - Requiere haber aplicado antes la migracion 20261204120000_uso_diario.sql
--     y que exista public.rs_ops_puntos (hotfix 20261130 / migracion 137000).
--   - Resultado esperado: 12 pruebas, todas "ok" (0 fallos).
-- =====================================================================

begin;
-- 20261211100000: el registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(12);

-- ---------------------------------------------------------------------
-- 0) EXISTENCIA Y DISENO
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('public.rs_uso_diario(integer)') is not null
  or to_regprocedure('public.rs_uso_diario()') is not null,
  'U1 existe public.rs_uso_diario');

select ok(
  to_regprocedure('privado.rs_uso_diario_datos(integer)') is not null
  or to_regprocedure('privado.rs_uso_diario_datos()') is not null,
  'U2 existe privado.rs_uso_diario_datos');

select ok(
  not (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rs_uso_diario'
  ),
  'U3 el envoltorio publico NO es security definer');

select is(
  (select proargnames from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'rs_uso_diario'),
  '{p_dias,dia,personas_activas,respuestas}'::text[],
  'U4 el resultado solo tiene dia, personas_activas y respuestas');

-- ---------------------------------------------------------------------
-- 1) PERMISOS
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.rs_uso_diario(integer)', 'EXECUTE'),
  'U5 anon no puede ejecutar rs_uso_diario');

select ok(
  has_function_privilege('authenticated', 'public.rs_uso_diario(integer)', 'EXECUTE'),
  'U6 authenticated puede llamar rs_uso_diario (el cuerpo filtra por plan)');

select ok(
  not has_function_privilege('anon', 'privado.rs_uso_diario_datos(integer)', 'EXECUTE'),
  'U7 anon no puede ejecutar la funcion interna privada');

-- ---------------------------------------------------------------------
-- 2) FIXTURES (2 cuentas + 3 operaciones en 2 dias)
-- ---------------------------------------------------------------------
create temp table _fij on commit drop as
select '20000000-0000-4000-8000-000000000001'::uuid as uid, 'uso-a@rs-test.local' as email, 'desarrollador' as plan
union all select '20000000-0000-4000-8000-000000000002'::uuid, 'uso-b@rs-test.local', 'basico'::text as plan;

insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
select uid, email, 'x', now(), now(), now(), jsonb_build_object('nombre', email)
from _fij;

-- El tope desarrollador exige el secreto del Vault; en la prueba local se
-- omite ese trigger (se restaura al final) para fijar el plan del fixture.
alter table public.perfiles disable trigger rs_tope_desarrollador_trg;
update public.perfiles p set plan = 'desarrollador'
from _fij f where p.id = f.uid and f.plan = 'desarrollador';

-- 3 operaciones: 2 del desarrollador hoy, 1 de la otra cuenta ayer
insert into public.rs_ops_puntos (op, usuario, creado) values
  ('21000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'::uuid, now()),
  ('21000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001'::uuid, now() - interval '2 minutes'),
  ('21000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002'::uuid, now() - interval '1 day');

-- Los roles simulados necesitan leer los fixtures temporales.
do $$
declare
  temp_schema name;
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
  json_build_object('sub', (select uid from _fij where plan = 'basico'), 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where plan = 'basico'), true);
select set_config('role', 'authenticated', true);

select throws_ok(
  'select * from public.rs_uso_diario(7)',
  'P0001', 'El uso agregado solo puede consultarlo el rol desarrollador.',
  'U8 un authenticated sin plan desarrollador recibe error');

-- ---------------------------------------------------------------------
-- 4) CON PLAN DESARROLLADOR: agregados correctos
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', (select uid from _fij where plan = 'desarrollador'), 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where plan = 'desarrollador'), true);

select is(
  (select personas_activas from public.rs_uso_diario(7) where dia = (now())::date),
  1::bigint,
  'U9 hoy: 1 persona activa');

select is(
  (select respuestas from public.rs_uso_diario(7) where dia = (now())::date),
  2::bigint,
  'U10 hoy: 2 respuestas');

select is(
  (select personas_activas from public.rs_uso_diario(7) where dia = (now() - interval '1 day')::date),
  1::bigint,
  'U11 ayer: 1 persona activa');

select is(
  (select respuestas from public.rs_uso_diario(7) where dia = (now() - interval '1 day')::date),
  1::bigint,
  'U12 ayer: 1 respuesta');

-- Restaurar el trigger (la transaccion tambien hace rollback de todo).
reset role;
alter table public.perfiles enable trigger rs_tope_desarrollador_trg;

select * from finish();

rollback;
