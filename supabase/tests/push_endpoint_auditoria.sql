-- =====================================================================
-- M2 y su correccion M2b (5 de diciembre de 2026) - PRUEBA PGTAP
-- supabase/tests/push_endpoint_auditoria.sql
--
-- Que verifica:
--   1. El CHECK push_endpoint_servicio_conocido existe.
--   2. Acepta los cuatro servicios de push y rechaza http://, dominios
--      ajenos y dominios que solo imitan a uno conocido.
--   3. La funcion del trigger vive en privado, nadie puede ejecutarla por
--      RPC y el trigger existe.
--   4. Cambiar rol, plan o baneado deja una fila en auditoria con el valor
--      anterior y el nuevo; cambiar el nombre no deja fila; el detalle no
--      lleva correos.
--
-- COMO CORRERLA (persona duena):
--   - UNICAMENTE contra Supabase local o una instancia desechable; NUNCA
--     contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/push_endpoint_auditoria.sql
--   - Requiere haber aplicado 20261205100000_push_endpoint_auditoria.sql y
--     20261205120000_push_endpoint_correccion.sql (la segunda reemplaza
--     los objetos de la primera).
--   - Resultado esperado: 18 pruebas, todas "ok". Todo se deshace al final.
-- =====================================================================

begin;
-- 20261211100000: el registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(18);

-- ---------------------------------------------------------------------
-- 0) DISENO
-- ---------------------------------------------------------------------
select ok(
  exists (select 1 from pg_constraint
          where conrelid = 'public.push_suscripciones'::regclass
            and conname = 'push_endpoint_servicio_conocido'),
  'P1 existe el CHECK push_endpoint_servicio_conocido');

select ok(
  to_regprocedure('privado.rs_auditar_perfil()') is not null
  and to_regprocedure('public.rs_auditar_perfil()') is null,
  'P2 la funcion del trigger vive en privado y no en public');

select ok(
  not has_function_privilege('anon', 'privado.rs_auditar_perfil()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'privado.rs_auditar_perfil()', 'EXECUTE'),
  'P3 anon y authenticated no pueden ejecutar la funcion');

select ok(
  exists (select 1 from pg_trigger
          where tgrelid = 'public.perfiles'::regclass and tgname = 'rs_auditar_perfil_trg'),
  'P4 existe el trigger rs_auditar_perfil_trg');

select ok(
  not exists (select 1 from pg_constraint where conname = 'push_endpoint_https_ok')
  and to_regprocedure('public.rs_endpoint_push_ok(text)') is null
  and to_regprocedure('public.rs_audita_perfiles()') is null,
  'P4b no quedan el CHECK ni las funciones de 20261205100000');

-- ---------------------------------------------------------------------
-- 1) FIXTURE
-- ---------------------------------------------------------------------
insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
values ('30000000-0000-4000-8000-000000000001', 'm2-a@rs-test.local', 'x', now(), now(), now(),
        jsonb_build_object('nombre', 'Prueba M2'));

-- ---------------------------------------------------------------------
-- 2) CHECK DEL ENDPOINT
-- ---------------------------------------------------------------------
select lives_ok($$
  insert into public.push_suscripciones (usuario, endpoint) values
    ('30000000-0000-4000-8000-000000000001', 'https://fcm.googleapis.com/fcm/send/abc123'),
    ('30000000-0000-4000-8000-000000000001', 'https://updates.push.services.mozilla.com/wpush/v2/abc'),
    ('30000000-0000-4000-8000-000000000001', 'https://web.push.apple.com/QAbc'),
    ('30000000-0000-4000-8000-000000000001', 'https://wns2-par02p.notify.windows.com/w/?token=abc')
$$, 'P5 acepta FCM, Mozilla, Apple y Windows');

-- Regresion de 20261205100000: un estudiante con sesion debe poder suscribirse
select set_config('request.jwt.claims', json_build_object('sub', '30000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select lives_ok($$
  insert into public.push_suscripciones (usuario, endpoint)
  values ('30000000-0000-4000-8000-000000000001', 'https://fcm.googleapis.com/fcm/send/estudiante')
$$, 'P5b un usuario con sesion puede guardar su suscripcion (sin «permission denied»)');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claim.sub', '', true);

select throws_ok($$
  insert into public.push_suscripciones (usuario, endpoint)
  values ('30000000-0000-4000-8000-000000000001', 'http://fcm.googleapis.com/fcm/send/abc')
$$, '23514', null, 'P6 rechaza http://');

select throws_ok($$
  insert into public.push_suscripciones (usuario, endpoint)
  values ('30000000-0000-4000-8000-000000000001', 'https://atacante.example.com/recibir')
$$, '23514', null, 'P7 rechaza un dominio ajeno');

select throws_ok($$
  insert into public.push_suscripciones (usuario, endpoint)
  values ('30000000-0000-4000-8000-000000000001', 'https://fcm.googleapis.com.atacante.example/x')
$$, '23514', null, 'P8 rechaza un dominio que imita a FCM');

select throws_ok($$
  insert into public.push_suscripciones (usuario, endpoint)
  values ('30000000-0000-4000-8000-000000000001', 'https://notify.windows.com.atacante.example/x')
$$, '23514', null, 'P9 rechaza un dominio que imita a Windows');

select throws_ok($$
  insert into public.push_suscripciones (usuario, endpoint)
  values ('30000000-0000-4000-8000-000000000001', 'https://169.254.169.254/latest/meta-data')
$$, '23514', null, 'P10 rechaza una IP interna');

-- ---------------------------------------------------------------------
-- 3) AUDITORIA (como postgres: el guardian de perfiles lo permite)
-- ---------------------------------------------------------------------
create temp table _antes on commit drop as
select coalesce(max(id), 0) as id from public.auditoria;

update public.perfiles set nombre = 'Otro nombre'
where id = '30000000-0000-4000-8000-000000000001';

select is(
  (select count(*) from public.auditoria where id > (select id from _antes)),
  0::bigint,
  'P11 cambiar el nombre no deja registro');

update public.perfiles set rol = 'profesor'
where id = '30000000-0000-4000-8000-000000000001';

select ok(
  exists (select 1 from public.auditoria
          where id > (select id from _antes) and accion = 'perfil_cambio'
            and detalle like '%30000000-0000-4000-8000-000000000001%'
            and detalle like '%rol: estudiante -> profesor%'),
  'P12 el cambio de rol queda registrado con antes y despues');

update public.perfiles set plan = 'pro'
where id = '30000000-0000-4000-8000-000000000001';

select ok(
  exists (select 1 from public.auditoria
          where id > (select id from _antes) and detalle like '%plan: basico -> pro%'),
  'P13 el cambio de plan queda registrado');

update public.perfiles set baneado = true
where id = '30000000-0000-4000-8000-000000000001';

select ok(
  exists (select 1 from public.auditoria
          where id > (select id from _antes) and detalle like '%baneado: false -> true%'),
  'P14 el baneo queda registrado');

select is(
  (select count(*) from public.auditoria where id > (select id from _antes)),
  3::bigint,
  'P15 un registro por cada cambio');

select ok(
  not exists (select 1 from public.auditoria
              where id > (select id from _antes) and detalle ~ '@'),
  'P16 el detalle no lleva correos');

select * from finish();

rollback;
