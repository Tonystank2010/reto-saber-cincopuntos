-- =====================================================================
-- T3 (plan de agentes) - PRUEBAS RLS CON PGTAP
-- supabase/tests/rls.sql
--
-- Que verifica (plan, tarea T3):
--   1. Un estudiante NO lee el progreso ni el perfil de otro.
--   2. Un profesor solo ve estudiantes y progreso de SU grado.
--   3. Un baneado no lee nada (ni lo propio).
--   4. anon no lee los perfiles ni el progreso sinteticos.
--   5. Nadie se sube su propio plan (guardia de columnas).
--   6. Nadie gana mas de +500 puntos por actualizacion (guardia de puntos).
--   7. Las funciones de push existen, no son ejecutables por usuarios y
--      rechazan franjas invalidas.
--
-- COMO CORRERLA (persona duena; correr ANTES y DESPUES de aplicar
-- M4 y M5, regla del plan):
--   - Ejecutar UNICAMENTE contra Supabase local o una instancia temporal
--     desechable y confirmada; NUNCA contra produccion ni el SQL Editor de
--     un proyecto remoto. No usar una URL/credencial de produccion.
--   - Para Supabase local iniciado en el puerto predeterminado:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
--     Para una instancia temporal, confirmar primero que es aislada y usar
--     su conexion temporal, nunca una variable generica que pueda apuntar a
--     produccion.
--   - Resultado esperado: 39 pruebas, todas "ok" (0 fallos).
--
-- Nota: usa el correo del Vault rs_correo_autorizado via privado.rs_es_admin()
-- (M4). Si el secreto no existe, rs_es_admin() devuelve false y las pruebas
-- de estudiante/profesor/baneado siguen siendo validas.
-- =====================================================================

begin;
-- 20261211100000: el registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(39);

-- ---------------------------------------------------------------------
-- 0) FUNCIONES PUSH: existen, no son publicas y validan la franja
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('public.rs_push_franja(text)') is not null,
  'P1 existe public.rs_push_franja(text)');

select ok(
  to_regprocedure('public.rs_push_racha()') is not null,
  'P2 existe public.rs_push_racha()');

select ok(
  not has_function_privilege('anon', 'public.rs_push_franja(text)', 'EXECUTE'),
  'P3 anon no puede ejecutar rs_push_franja(text)');

select ok(
  not has_function_privilege('authenticated', 'public.rs_push_franja(text)', 'EXECUTE'),
  'P4 authenticated no puede ejecutar rs_push_franja(text)');

select ok(
  not has_function_privilege('anon', 'public.rs_push_racha()', 'EXECUTE'),
  'P5 anon no puede ejecutar rs_push_racha()');

select ok(
  not has_function_privilege('authenticated', 'public.rs_push_racha()', 'EXECUTE'),
  'P6 authenticated no puede ejecutar rs_push_racha()');

select throws_ok(
  'select public.rs_push_franja(''otra'')',
  'P0001', 'franja no valida: otra',
  'P7 rs_push_franja rechaza una franja desconocida');

-- ---------------------------------------------------------------------
-- FIXTURES (5 cuentas + 2 filas de progreso; el trigger handle_new_user
-- crea los perfiles solos al insertar en auth.users)
-- ---------------------------------------------------------------------
-- IDs fijos permiten consultar los fixtures desde aserciones pgTAP dinámicas
-- sin depender del acceso a la tabla temporal durante su ejecución.
create temp table _fij on commit drop as
select '10000000-0000-4000-8000-000000000001'::uuid as uid, 'est-a@rs-test.local' as email, 'estudiante' as tipo, '9A' as grado
union all select '10000000-0000-4000-8000-000000000002'::uuid, 'est-b@rs-test.local', 'estudiante', '9A'
union all select '10000000-0000-4000-8000-000000000003'::uuid, 'est-c@rs-test.local', 'estudiante', '10B'
union all select '10000000-0000-4000-8000-000000000004'::uuid, 'prof@rs-test.local',  'profesor',   '9A'
union all select '10000000-0000-4000-8000-000000000005'::uuid, 'ban@rs-test.local',   'baneado',    '9A';

insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
select uid, email, 'x', now(), now(), now(), jsonb_build_object('nombre', email)
from _fij;

-- ajustes que el registro no permite: rol/grado del profesor y el baneo
-- (como postgres, el guardia deja pasar: current_user in ('postgres',...))
update public.perfiles p set grado = f.grado
from _fij f where p.id = f.uid and f.tipo in ('estudiante','profesor');
update public.perfiles p set rol = 'profesor'
from _fij f where p.id = f.uid and f.tipo = 'profesor';
update public.perfiles p set baneado = true
from _fij f where p.id = f.uid and f.tipo = 'baneado';

insert into public.progreso (user_id, datos)
select uid, '{"rs-test":1}'::jsonb from _fij where email in ('est-a@rs-test.local','est-c@rs-test.local');

-- Los roles simulados necesitan leer solo los fixtures temporales, no filas reales.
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
-- 1) ANON: no ve filas sinteticas protegidas
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('request.jwt.claim.sub', '', true);
select set_config('role', 'anon', true);

select collect_tap(
  case
    when has_column_privilege('anon', 'public.perfiles', 'id', 'SELECT') then
      is_empty(
        'select 1 from public.perfiles where id = any(array[' ||
        '''10000000-0000-4000-8000-000000000001''::uuid,' ||
        '''10000000-0000-4000-8000-000000000002''::uuid,' ||
        '''10000000-0000-4000-8000-000000000003''::uuid,' ||
        '''10000000-0000-4000-8000-000000000004''::uuid,' ||
        '''10000000-0000-4000-8000-000000000005''::uuid])',
        'A1 anon con SELECT no ve perfiles sinteticos por RLS')
    else pass('A1 SELECT sobre perfiles denegado a anon por privilegios')
  end
);

select collect_tap(
  case
    when has_column_privilege('anon', 'public.progreso', 'user_id', 'SELECT') then
      is_empty(
        'select 1 from public.progreso where user_id = any(array[' ||
        '''10000000-0000-4000-8000-000000000001''::uuid,' ||
        '''10000000-0000-4000-8000-000000000003''::uuid])',
        'A2 anon con SELECT no ve progreso sintetico por RLS')
    else pass('A2 SELECT sobre progreso denegado a anon por privilegios')
  end
);

reset role;

-- ---------------------------------------------------------------------
-- 2) ESTUDIANTE: ve lo suyo, NADA de los demas
-- ---------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), 'role', 'authenticated')::text,
  true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), true);
select set_config('role', 'authenticated', true);

select is(
  (select count(*) from public.progreso),
  1::bigint, 'T1 estudiante A ve solo su propia fila de progreso');

select is(
  (select count(*) from public.progreso pr join _fij f on f.uid = pr.user_id where f.email = 'est-c@rs-test.local'),
  0::bigint, 'T2 estudiante A no ve el progreso de C (otro estudiante)');

select is(
  (select count(*) from public.perfiles),
  1::bigint, 'T3 estudiante A ve solo su propio perfil');

select is(
  (select count(*) from public.perfiles p join _fij f on f.uid = p.id where f.email = 'est-b@rs-test.local'),
  0::bigint, 'T4 estudiante A no ve el perfil de B');

-- ---------------------------------------------------------------------
-- 3) PROFESOR: solo SU grado (y solo estudiantes)
-- ---------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'prof@rs-test.local'), 'role', 'authenticated')::text,
  true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'prof@rs-test.local'), true);
select set_config('role', 'authenticated', true);

select is(
  (select count(*) from public.perfiles p join _fij f on f.uid = p.id where f.tipo = 'estudiante'),
  2::bigint, 'T5 profesor ve solo A y B de su grado 9A (C es de 10B; baneado no cuenta)');

select is(
  (select count(*) from public.perfiles p join _fij f on f.uid = p.id where f.grado = '10B'),
  0::bigint, 'T6 profesor no ve al estudiante de otro grado');

select is(
  (select count(*) from public.progreso pr join _fij f on f.uid = pr.user_id where f.grado = '9A'),
  1::bigint, 'T7 profesor ve el progreso del estudiante de su grado');

select is(
  (select count(*) from public.progreso pr join _fij f on f.uid = pr.user_id where f.grado = '10B'),
  0::bigint, 'T8 profesor no ve el progreso de otro grado');

-- ---------------------------------------------------------------------
-- 4) BANEADO: no lee nada (ni lo propio)
-- ---------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'ban@rs-test.local'), 'role', 'authenticated')::text,
  true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'ban@rs-test.local'), true);
select set_config('role', 'authenticated', true);

select is((select count(*) from public.perfiles), 0::bigint,
  'T9 baneado no ve ningun perfil (ni el propio)');

select is((select count(*) from public.progreso), 0::bigint,
  'T10 baneado no ve ningun progreso (ni el propio si lo tuviera)');

select is((select count(*) from public.tareas), 0::bigint,
  'T11 baneado no ve tareas');

-- ---------------------------------------------------------------------
-- 5) GUARDIAS: auto-promocion de plan y tope de puntos
-- ---------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), 'role', 'authenticated')::text,
  true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('role', 'authenticated', true);

select is(auth.role(), 'authenticated',
  'T12 el contexto autenticado se identifica por el rol JWT');

select throws_ok(
  format('update public.perfiles set plan = ''pro'' where id = %L', (select uid from _fij where email = 'est-a@rs-test.local')),
  'P0001', NULL,
  'T13 nadie se sube su propio plan (el guardia de columnas lo rechaza)');

select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('role', 'service_role', true);
select lives_ok(
  format('update public.perfiles set plan = ''pro'' where id = %L', (select uid from _fij where email = 'est-a@rs-test.local')),
  'T14 service_role conserva la administracion de planes');

reset role;
select set_config('request.jwt.claims', '{}', true);
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claim.role', '', true);
select lives_ok(
  format('update public.perfiles set plan = ''premium'' where id = %L', (select uid from _fij where email = 'est-a@rs-test.local')),
  'T15 la sesion SQL administrativa conserva la administracion de planes');

select set_config(
  'request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), 'role', 'authenticated')::text,
  true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('role', 'authenticated', true);

update public.perfiles set puntos = 600 where id = (select uid from _fij where email = 'est-a@rs-test.local');
select is(
  (select puntos::bigint from public.perfiles where id = (select uid from _fij where email = 'est-a@rs-test.local')),
  500::bigint, 'T16 tope de puntos: pedir +600 queda en +500 (guardia de puntos)');

-- ---------------------------------------------------------------------
-- 6) LIGA (M9): funcion public.rs_liga en lugar de la vista liga_publica
--    (solo 7 columnas publicas, nunca user_id ni datos personales;
--     anon sin acceso H4; baneados excluidos; tope de filas en SQL)
-- ---------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{}', true);
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claim.role', '', true);

select is(to_regclass('public.liga_publica'), NULL::regclass,
  'L1 la vista liga_publica ya no existe (reemplazada por rs_liga)');

select is(
  (select array_agg(x order by o)
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     cross join lateral unnest(p.proargnames) with ordinality as u(x, o)
    where n.nspname = 'public' and p.proname = 'rs_liga'),
  array['nombre','liga','wk','wxp','xp','ok','tot']::text[],
  'L2 rs_liga devuelve exactamente las 7 columnas permitidas (sin user_id)');

select is(
  has_function_privilege('anon', 'public.rs_liga()', 'EXECUTE'),
  false, 'L3 anon NO puede ejecutar rs_liga (H4: liga solo con sesion)');

select is(
  has_function_privilege('authenticated', 'public.rs_liga()', 'EXECUTE'),
  true, 'L4 authenticated SI puede ejecutar rs_liga');

select is(
  (select prosecdef from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'rs_liga'),
  false, 'L5 el envoltorio public.rs_liga NO es SECURITY DEFINER (linter sin ERROR)');

select is(
  has_function_privilege('anon', 'privado.rs_liga_datos()', 'EXECUTE'),
  false, 'L6 anon NO puede ejecutar la funcion interna privado.rs_liga_datos()');

select is(
  (select position('limit 500' in pg_get_functiondef('privado.rs_liga_datos()'::regprocedure)) > 0),
  true, 'L7 la lectura protegida tiene tope de filas en SQL (limit 500)');

-- Runtime: fixtures de liga (dentro de la transaccion; rollback al final).
-- La fila del baneado y el dato no numerico NO deben filtrarse a la salida.
update public.progreso set datos = jsonb_build_object(
  'users', jsonb_build_object(
    'ua', jsonb_build_object('name', 'Est de Prueba A', 'liga', '1', 'wk', '50', 'wxp', '30', 'xp', '120', 'ok', '7', 'tot', '10'),
    'ub', jsonb_build_object('name', 'Liga Rara', 'liga', 'abc', 'wk', '50', 'wxp', '5', 'xp', '9', 'ok', '1', 'tot', '2')))
 where user_id = (select uid from _fij where email = 'est-a@rs-test.local');

insert into public.progreso (user_id, datos)
values ((select uid from _fij where email = 'ban@rs-test.local'),
        jsonb_build_object('users', jsonb_build_object(
          'ub', jsonb_build_object('name', 'Deberia No Aparecer', 'liga', '1', 'wk', '50', 'wxp', '99', 'xp', '999', 'ok', '9', 'tot', '9'))));

select set_config(
  'request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), 'role', 'authenticated')::text,
  true);
select set_config('request.jwt.claim.sub', (select uid::text from _fij where email = 'est-a@rs-test.local'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('role', 'authenticated', true);

select is(
  (select count(*) from public.rs_liga()),
  2::bigint, 'L8 la liga devuelve solo las cuentas validas (baneado excluido)');

select is_empty(
  'select 1 from public.rs_liga() where nombre = ''Deberia No Aparecer''',
  'L9 la liga nunca muestra la fila de un baneado');

select is(
  (select liga from public.rs_liga() where nombre = 'Liga Rara'),
  0, 'L10 un valor no numerico escrito por el cliente cuenta como 0 y no rompe la liga');

-- ---------------------------------------------------------------------
-- 7) WARNs del linter fijados por contrato (rs_mi_plan y rs_registrar_puntos):
--    el linter avisa que ambas funciones SECURITY DEFINER son ejecutables por
--    authenticated. Es INTENCIONAL y el juego las necesita:
--      * rs_mi_plan():  public/juego/Reto-Saber.html ~5195, c.rpc('rs_mi_plan')
--        decide el plan del servidor (compuerta de v83.3/v97); las politicas
--        RLS tambien la usan internamente.
--      * rs_registrar_puntos(uuid,integer): ~369, cola RSXP (M6): los puntos
--        se registran en el servidor, nunca propuestos por el cliente.
--    Revocar EXECUTE a authenticated romperia el juego. anon SI debe estar
--    revocado (migracion 20261130142000). Estas pruebas fijan ese contrato.
-- ---------------------------------------------------------------------
select is(
  has_function_privilege('authenticated', 'public.rs_mi_plan()', 'EXECUTE'),
  true, 'W1 authenticated conserva EXECUTE en rs_mi_plan (el juego la usa con rpc)');

select is(
  has_function_privilege('anon', 'public.rs_mi_plan()', 'EXECUTE'),
  false, 'W2 anon NO puede ejecutar rs_mi_plan (migracion 20261130142000)');

select is(
  has_function_privilege('authenticated', 'public.rs_registrar_puntos(uuid, integer)', 'EXECUTE'),
  true, 'W3 authenticated conserva EXECUTE en rs_registrar_puntos (M6: cola RSXP)');

select is(
  has_function_privilege('anon', 'public.rs_registrar_puntos(uuid, integer)', 'EXECUTE'),
  false, 'W4 anon NO puede ejecutar rs_registrar_puntos (migracion 20261130142000)');

-- ---------------------------------------------------------------------
select * from finish();
rollback;
