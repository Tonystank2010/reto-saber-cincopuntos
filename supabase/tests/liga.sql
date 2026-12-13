-- =====================================================================
-- PRUEBA PGTAP DE LA LIGA (M9): public.rs_liga() y privado.rs_liga_datos()
-- supabase/tests/liga.sql
--
-- Que verifica (sobre 20261204100000_liga_funcion.sql):
--   1. Las dos funciones existen; el envoltorio publico NO es security
--      definer y la lectura protegida de privado SI.
--   2. Las columnas devueltas son exactamente las 7 permitidas (nombre,
--      liga, wk, wxp, xp, ok, tot): nunca user_id, correos ni historiales.
--   3. anon no puede ejecutar ninguna; authenticated si puede ejecutar el
--      envoltorio (y necesita EXECUTE sobre la de privado para que el
--      envoltorio invoker la llame).
--   4. La vista vieja public.liga_publica ya no existe.
--   5. Con fixtures: el baneado no aparece, el orden es estable (wk desc,
--      wxp desc), el nombre vacio queda "Estudiante", los valores no
--      numericos caen a 0, el nombre se recorta a 40 caracteres y el
--      conteo total es el esperado.
--
-- COMO CORRERLA (persona duena):
--   - UNICAMENTE contra Supabase local o una instancia desechable; NUNCA
--     contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/liga.sql
--   - Requiere haber aplicado antes TODAS las migraciones de
--     supabase/migrations/ en orden (incluida la 20261204100000).
--   - Resultado esperado: 16 pruebas, todas "ok". Todo se deshace al final.
-- =====================================================================

begin;
-- El registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(16);

-- ---------------------------------------------------------------------
-- 0) EXISTENCIA Y DISENO
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('public.rs_liga()') is not null,
  'L1 existe public.rs_liga()');

select ok(
  to_regprocedure('privado.rs_liga_datos()') is not null,
  'L2 existe privado.rs_liga_datos()');

select ok(
  not (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rs_liga'
  ),
  'L3 el envoltorio publico NO es security definer');

select ok(
  (
    select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privado' and p.proname = 'rs_liga_datos'
  ),
  'L4 la lectura protegida de privado SI es security definer');

select is(
  (select proargnames from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'rs_liga'),
  '{nombre,liga,wk,wxp,xp,ok,tot}'::text[],
  'L5 el resultado solo tiene las 7 columnas de la liga (sin user_id, correos ni historiales)');

select ok(
  to_regclass('public.liga_publica') is null,
  'L6 la vista vieja liga_publica ya no existe');

-- ---------------------------------------------------------------------
-- 1) PERMISOS
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.rs_liga()', 'execute'),
  'L7 anon no puede ejecutar public.rs_liga');

select ok(
  not has_function_privilege('anon', 'privado.rs_liga_datos()', 'execute'),
  'L8 anon no puede ejecutar privado.rs_liga_datos');

select ok(
  has_function_privilege('authenticated', 'public.rs_liga()', 'execute'),
  'L9 authenticated si puede ejecutar public.rs_liga');

select ok(
  has_function_privilege('authenticated', 'privado.rs_liga_datos()', 'execute'),
  'L10 authenticated tiene EXECUTE sobre la funcion de privado (la necesita el envoltorio invoker)');

-- ---------------------------------------------------------------------
-- 2) FIXTURES: 5 personas
--    A (Ana, wxp 120), B (Beto, wxp 300), C (baneado, wxp 9999),
--    D (sin nombre y valores basura), E (nombre de 50 caracteres).
-- ---------------------------------------------------------------------
create temp table _fij on commit drop as
select '31000000-0000-4000-8000-000000000001'::uuid as uid, 'liga-a@rs-test.local' as email,
       jsonb_build_object('name', 'Ana', 'liga', 2, 'wk', 100, 'wxp', 120, 'xp', 1000, 'ok', 80, 'tot', 100) as usuario
union all select '31000000-0000-4000-8000-000000000002'::uuid, 'liga-b@rs-test.local',
       jsonb_build_object('name', 'Beto', 'liga', 2, 'wk', 100, 'wxp', 300, 'xp', 2000, 'ok', 150, 'tot', 180)
union all select '31000000-0000-4000-8000-000000000003'::uuid, 'liga-c@rs-test.local',
       jsonb_build_object('name', 'Baneado', 'liga', 3, 'wk', 100, 'wxp', 9999, 'xp', 9999, 'ok', 1, 'tot', 1)
union all select '31000000-0000-4000-8000-000000000004'::uuid, 'liga-d@rs-test.local',
       jsonb_build_object('name', '', 'liga', 'x', 'wk', 'lento', 'wxp', 'abc', 'xp', 'cero', 'ok', 'no', 'tot', 'si')
union all select '31000000-0000-4000-8000-000000000005'::uuid, 'liga-e@rs-test.local',
       jsonb_build_object('name', repeat('E', 50), 'liga', 1, 'wk', 100, 'wxp', 5, 'xp', 50, 'ok', 4, 'tot', 10);

insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
select uid, email, 'x', now(), now(), now(), jsonb_build_object('nombre', email)
from _fij;

-- Cada persona guarda su progreso con el formato del juego:
-- progreso.datos = {"users": {"<correo>": {name, liga, wk, wxp, xp, ok, tot}}}
insert into public.progreso (user_id, datos)
select uid, jsonb_build_object('users', jsonb_build_object(email, usuario))
from _fij;

-- El baneado: la liga debe excluirlo (misma regla que la vista retirada)
update public.perfiles set baneado = true
where id = (select uid from _fij where email = 'liga-c@rs-test.local');

-- Permitir que los roles con sesion consulten la tabla temporal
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
-- 3) COMO authenticated (una sesion real consulta rpc('rs_liga'))
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"31000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000001', true);
select set_config('role', 'authenticated', true);

select is(
  (select count(*) from public.rs_liga()),
  4::bigint,
  'L11 aparecen las 4 personas no baneadas (el baneado queda fuera)');

select is(
  (select nombre from public.rs_liga() limit 1),
  'Beto',
  'L12 el orden es estable: primero el de mas XP semanal (Beto, 300)');

select is(
  (select nombre from public.rs_liga() offset 1 limit 1),
  'Ana',
  'L13 segundo puesto con 120 de XP semanal (Ana)');

select is(
  (select nombre from public.rs_liga() where wxp = 0 and liga = 0),
  'Estudiante',
  'L14 sin nombre y con valores no numericos: "Estudiante" y 0 (casts tolerantes)');

select is(
  (select length(nombre) from public.rs_liga() where nombre like 'EEEE%'),
  40,
  'L15 el nombre se recorta a 40 caracteres');

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------
-- 4) PRIVACIDAD: la salida nunca trae identificadores
-- ---------------------------------------------------------------------
select is(
  (select count(*) from public.rs_liga() as l
   where l.nombre ~ '@' or l.nombre ~ '[0-9a-f]{8}-[0-9a-f]{4}'),
  0::bigint,
  'L16 ningun nombre trae correo ni uuid (privacidad de la vista retirada)');

select * from finish();
rollback;
