-- =====================================================================
-- M2 (plan del 5 de diciembre) - PRUEBA PGTAP DE PUSH + AUDITORIA
-- supabase/tests/push_endpoint_auditoria.sql
--
-- Que verifica:
--   1. El CHECK push_endpoint_https_ok existe sobre push_suscripciones.
--   2. Las dos funciones existen y NINGUNA es security definer.
--   3. El trigger rs_audita_perfiles_trg existe sobre perfiles.
--   4. anon no puede ejecutar ninguna de las dos funciones.
--   5. La funcion validadora acepta los dominios Web Push conocidos y
--      rechaza http, dominios ajenos y suplantaciones de dominio.
--   6. Un INSERT con endpoint ajeno falla con 23514; uno de FCM pasa.
--   7. Cambiar rol/plan/baneado deja fila en auditoria; cambiar el nombre
--      no deja fila.
--
-- COMO CORRERLA (persona duena):
--   - Ejecutar UNICAMENTE contra Supabase local o instancia temporal
--     desechable; NUNCA contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/push_endpoint_auditoria.sql
--   - Requiere haber aplicado antes 20261205100000_push_endpoint_auditoria.sql
--     (y el baseline 20261130130000, que crea push_suscripciones/auditoria).
--   - Resultado esperado: 12 pruebas, todas "ok" (0 fallos).
-- =====================================================================

begin;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(12);

-- ---------------------------------------------------------------------
-- 0) EXISTENCIA Y DISENO
-- ---------------------------------------------------------------------
select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.push_suscripciones'::regclass
      and conname = 'push_endpoint_https_ok'
  ),
  'A1 existe el CHECK push_endpoint_https_ok');

select is(
  (select count(*) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where (n.nspname, p.proname) in
         (('public','rs_endpoint_push_ok'), ('public','rs_audita_perfiles'))
     and p.prosecdef),
  0::bigint,
  'A2 ninguna funcion nueva es security definer');

select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.perfiles'::regclass
      and tgname = 'rs_audita_perfiles_trg'
      and not tgisinternal
  ),
  'A3 existe el trigger rs_audita_perfiles_trg en perfiles');

-- ---------------------------------------------------------------------
-- 1) PERMISOS
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.rs_endpoint_push_ok(text)', 'EXECUTE'),
  'A4 anon no puede ejecutar rs_endpoint_push_ok');

select ok(
  not has_function_privilege('anon', 'public.rs_audita_perfiles()', 'EXECUTE'),
  'A5 anon no puede ejecutar rs_audita_perfiles');

-- ---------------------------------------------------------------------
-- 2) VALIDADOR DE ENDPOINT
-- ---------------------------------------------------------------------
select is(
  (select public.rs_endpoint_push_ok(x) from (values
     ('https://fcm.googleapis.com/fcm/send/abc'),
     ('https://updates.push.services.mozilla.com/wpush/v2/abc'),
     ('https://web.push.apple.com/abc123'),
     ('https://db5.notify.windows.com/abc')
   ) as t(x)),
  (select t from (values
     (true),(true),(true),(true)
   ) as t(t)),
  'A6 acepta los 4 dominios Web Push conocidos');

select is(
  (select public.rs_endpoint_push_ok(x) from (values
     ('http://fcm.googleapis.com/fcm/send/abc'),
     ('https://malicioso.ejemplo/empujar'),
     ('https://fcm.googleapis.com.malicioso.ejemplo/fcm/send'),
     (null::text)
   ) as t(x)),
  (select t from (values
     (false),(false),(false),(false)
   ) as t(t)),
  'A7 rechaza http, dominios ajenos, suplantacion y nulo');

-- ---------------------------------------------------------------------
-- 3) FIXTURES (1 cuenta)
-- ---------------------------------------------------------------------
create temp table _fij on commit drop as
select '20000000-0000-4000-8000-0000000000a1'::uuid as uid, 'm2-a@rs-test.local' as email;

insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
select uid, email, 'x', now(), now(), now(), jsonb_build_object('nombre', email)
from _fij;

-- ---------------------------------------------------------------------
-- 4) CHECK A NIVEL DE TABLA
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', (select uid::text from _fij), 'role', 'authenticated')::text, true);
select set_config('role', 'authenticated', true);

select throws_ok(
  'insert into public.push_suscripciones (usuario, endpoint, claves) values (''20000000-0000-4000-8000-0000000000a1'', ''https://malicioso.ejemplo/empujar'', ''{}''::jsonb)',
  '23514', null,
  'A8 un endpoint fuera de los dominios Web Push conocidos rompe el CHECK');

select lives_ok(
  'insert into public.push_suscripciones (usuario, endpoint, claves) values (''20000000-0000-4000-8000-0000000000a1'', ''https://fcm.googleapis.com/fcm/send/prueba'', ''{}''::jsonb)',
  'A9 un endpoint FCM legitimo se inserta sin error');

-- ---------------------------------------------------------------------
-- 5) AUDITORIA DE PERFILES
-- ---------------------------------------------------------------------
select set_config('role', 'postgres', true);
reset role;

-- 5a. Cambiar rol y baneado deja UNA fila con ambos campos.
update public.perfiles set rol = 'profesor', baneado = true
where id = (select uid from _fij);

select is(
  (select count(*) from public.auditoria
   where accion = 'perfil_actualizado'
     and detalle like '%rol: estudiante -> profesor%'
     and detalle like '%baneado: false -> true%'),
  1::bigint,
  'A10 un cambio de rol + baneado deja una fila de auditoria con ambos campos');

-- 5b. Cambiar el nombre NO deja fila de auditoria.
select is(
  (select count(*) from public.auditoria
   where accion = 'perfil_actualizado'),
  1::bigint,
  'A11 contador de auditoria antes del cambio de nombre');

update public.perfiles set nombre = 'Otro Nombre'
where id = (select uid from _fij);

select is(
  (select count(*) from public.auditoria
   where accion = 'perfil_actualizado'),
  1::bigint,
  'A12 cambiar el nombre no genera auditoria (solo rol/plan/baneado)');

select * from finish();

rollback;
