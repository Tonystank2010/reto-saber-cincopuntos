-- =====================================================================
-- T3 (plan de agentes) - PRUEBAS RLS CON PGTAP
-- supabase/tests/rls.sql
--
-- Que verifica (plan, tarea T3):
--   1. Un estudiante NO lee el progreso ni el perfil de otro.
--   2. Un profesor solo ve estudiantes y progreso de SU grado.
--   3. Un baneado no lee nada (ni lo propio).
--   4. Nadie se sube su propio plan (guardia de columnas).
--   5. Nadie gana mas de +500 puntos por actualizacion (guardia de puntos).
--
-- COMO CORRERLA (persona duena; correr ANTES y DESPUES de aplicar
-- M4 y M5, regla del plan):
--   - SQL Editor de Supabase: pegar el archivo COMPLETO y ejecutar.
--     Todo vive en una transaccion: las filas de prueba se crean y se
--     borran con el rollback final. No toca datos reales.
--   - O por psql: psql "$DATABASE_URL" -f supabase/tests/rls.sql
--   - Resultado esperado: 13 pruebas, todas "ok" (0 fallos).
--
-- Nota: usa el correo del Vault rs_correo_autorizado via privado.rs_es_admin()
-- (M4). Si el secreto no existe, rs_es_admin() devuelve false y las pruebas
-- de estudiante/profesor/baneado siguen siendo validas.
-- =====================================================================

begin;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(13);

-- ---------------------------------------------------------------------
-- FIXTURES (4 cuentas + 2 filas de progreso; el trigger handle_new_user
-- crea los perfiles solos al insertar en auth.users)
-- ---------------------------------------------------------------------
create temp table _fij on commit drop as
select gen_random_uuid() as uid, 'est-a@rs-test.local' as email, 'estudiante' as tipo, '9A' as grado
union all select gen_random_uuid(), 'est-b@rs-test.local', 'estudiante', '9A'
union all select gen_random_uuid(), 'est-c@rs-test.local', 'estudiante', '10B'
union all select gen_random_uuid(), 'prof@rs-test.local',  'profesor',   '9A'
union all select gen_random_uuid(), 'ban@rs-test.local',   'baneado',    '9A';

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

-- ---------------------------------------------------------------------
-- AYUDANTE DE SESION: simula a un usuario autenticado via JWT
-- ---------------------------------------------------------------------
create temp function _ses(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- ---------------------------------------------------------------------
-- 1) ESTUDIANTE: ve lo suyo, NADA de los demas
-- ---------------------------------------------------------------------
select _ses((select uid from _fij where email = 'est-a@rs-test.local'));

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
-- 2) PROFESOR: solo SU grado (y solo estudiantes)
-- ---------------------------------------------------------------------
select _ses((select uid from _fij where email = 'prof@rs-test.local'));

select is(
  (select count(*) from public.perfiles p join _fij f on f.uid = p.id where f.tipo = 'estudiante'),
  2::bigint, 'T5 profesor ve solo los 2 estudiantes de su grado 9A (A y B; C es de 10B, D baneado)');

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
-- 3) BANEADO: no lee nada (ni lo propio)
-- ---------------------------------------------------------------------
select _ses((select uid from _fij where email = 'ban@rs-test.local'));

select is((select count(*) from public.perfiles), 0::bigint,
  'T9 baneado no ve ningun perfil (ni el propio)');

select is((select count(*) from public.progreso), 0::bigint,
  'T10 baneado no ve ningun progreso (ni el propio si lo tuviera)');

select is((select count(*) from public.tareas), 0::bigint,
  'T11 baneado no ve tareas');

-- ---------------------------------------------------------------------
-- 4) GUARDIAS: auto-promocion de plan y tope de puntos
-- ---------------------------------------------------------------------
select _ses((select uid from _fij where email = 'est-a@rs-test.local'));

select throws_ok(
  format('update public.perfiles set plan = ''pro'' where id = %L', (select uid from _fij where email = 'est-a@rs-test.local')),
  'P0001', NULL,
  'T12 nadie se sube su propio plan (el guardia de columnas lo rechaza)');

update public.perfiles set puntos = 600 where id = (select uid from _fij where email = 'est-a@rs-test.local');
select is(
  (select puntos from public.perfiles where id = (select uid from _fij where email = 'est-a@rs-test.local')),
  500::bigint, 'T13 tope de puntos: pedir +600 queda en +500 (guardia de puntos)');

-- ---------------------------------------------------------------------
select * from finish();
rollback;
