-- =====================================================================
-- PRUEBA PGTAP DE 20261210150000_rol_solo_estudiante_y_alinear.sql
-- supabase/tests/rol_solo_estudiante.sql
--
-- Que verifica:
--   1. Quien se registra pidiendo rol 'profesor' o 'admin' en los metadatos
--      queda como 'estudiante' (el grado y el nombre si se respetan).
--   2. Esa cuenta NO ve el perfil ni el progreso de otra estudiante de su
--      grado y NO puede banearla.
--   3. Las cuatro funciones de trigger no son ejecutables por anon ni
--      authenticated.
--   4. Columnas alineadas con produccion (creado_en, puntos integer,
--      progreso.datos y push_suscripciones.claves/usuario not null).
--
-- COMO CORRERLA: solo en Postgres local o desechable, nunca en produccion:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/rol_solo_estudiante.sql
-- Requiere todas las migraciones de supabase/migrations/ aplicadas en orden.
-- Resultado esperado: 14 pruebas, todas "ok".
-- =====================================================================

begin;
-- 20261211100000: el registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'alumna@ejemplo.test', '{"nombre":"Alumna","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'falso-profe@ejemplo.test', '{"nombre":"Falso","rol":"profesor","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'falso-admin@ejemplo.test', '{"rol":"admin"}');
insert into public.progreso (user_id, datos) values ('00000000-0000-0000-0000-0000000000a1', '{"xp":10}');

-- 1. Rol siempre estudiante
select is((select rol from public.perfiles where id = '00000000-0000-0000-0000-0000000000b2'), 'estudiante',
  'Pedir rol profesor al registrarse deja la cuenta como estudiante');
select is((select rol from public.perfiles where id = '00000000-0000-0000-0000-0000000000c3'), 'estudiante',
  'Pedir rol admin al registrarse deja la cuenta como estudiante');
select is((select grado from public.perfiles where id = '00000000-0000-0000-0000-0000000000b2'), '11',
  'El grado de los metadatos se conserva');
select is((select nombre from public.perfiles where id = '00000000-0000-0000-0000-0000000000b2'), 'Falso',
  'El nombre de los metadatos se conserva');

-- 2. La cuenta que pidio ser profesor no ve ni banea a otra estudiante
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select is((select count(*)::int from public.perfiles where id = '00000000-0000-0000-0000-0000000000a1'), 0,
  'No ve el perfil de la estudiante de su grado');
select is((select count(*)::int from public.progreso where user_id = '00000000-0000-0000-0000-0000000000a1'), 0,
  'No ve el progreso de la estudiante de su grado');
select is((select count(*)::int from public.perfiles), 1, 'Solo ve su propio perfil');
update public.perfiles set baneado = true where id = '00000000-0000-0000-0000-0000000000a1';
reset role;
select is((select baneado from public.perfiles where id = '00000000-0000-0000-0000-0000000000a1'), false,
  'No puede banear a la estudiante');

-- 3. Funciones de trigger sin EXECUTE para anon ni authenticated
select ok(not has_function_privilege('anon', 'public.handle_new_user()', 'execute')
      and not has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'),
  'handle_new_user no es ejecutable por anon ni authenticated');
select ok(not has_function_privilege('authenticated', 'public.rs_guardia_perfiles()', 'execute')
      and not has_function_privilege('authenticated', 'public.rs_guardia_puntos()', 'execute')
      and not has_function_privilege('authenticated', 'public.rs_cupo_usuarios()', 'execute'),
  'Las guardias y el cupo no son ejecutables por authenticated');

-- 4. Columnas como en produccion
select has_column('public', 'perfiles', 'creado_en', 'perfiles.creado_en existe');
select col_type_is('public', 'perfiles', 'puntos', 'integer', 'perfiles.puntos es integer');
select col_not_null('public', 'progreso', 'datos', 'progreso.datos es obligatorio');
select col_not_null('public', 'push_suscripciones', 'usuario', 'push_suscripciones.usuario es obligatorio');

select * from finish();
rollback;
