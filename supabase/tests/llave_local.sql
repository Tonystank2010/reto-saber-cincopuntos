-- =====================================================================
-- PRUEBA PGTAP DE 20261211140000_llave_local.sql
-- supabase/tests/llave_local.sql
--
-- Solo en Postgres local o desechable, nunca en produccion.
-- Requiere todas las migraciones de supabase/migrations/ aplicadas en orden.
-- Resultado esperado: 14 pruebas, todas "ok". Todo se deshace al final.
-- =====================================================================

begin;
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000c0001', 'local1@ejemplo.test', '{"nombre":"Local","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000c0002', 'local2@ejemplo.test', '{"nombre":"Otro","grado":"11"}');
insert into privado.llaves_acceso (codigo, usos_max, usos) values
  ('RS-LOCA-LACT-0001', 1, 1),   -- ya usada por c0001
  ('RS-LOCA-LNUE-0002', 1, 0),   -- libre
  ('RS-LOCA-LAPA-0003', 1, 0);   -- apagada
update privado.llaves_acceso set activa = false where codigo = 'RS-LOCA-LAPA-0003';
insert into privado.llaves_usos (user_id, codigo) values ('00000000-0000-0000-0000-0000000c0001', 'RS-LOCA-LACT-0001');

-- 1. Estado de la llave (lo usa el juego local, tambien sin sesion)
select set_config('role', 'anon', true);
select is(public.rs_llave_estado('RS-LOCA-LACT-0001'), 'activa', 'L1 una llave activa ya usada sigue activa para su dueno');
select is(public.rs_llave_estado(' rs-loca-lact-0001 '), 'activa', 'L2 no importan mayusculas ni espacios');
select is(public.rs_llave_estado('RS-LOCA-LAPA-0003'), 'desactivada', 'L3 llave apagada');
select is(public.rs_llave_estado('RS-NOEX-ISTE-0000'), 'no_existe', 'L4 llave inexistente');
select is(public.rs_llave_estado(null), 'no_existe', 'L5 sin llave');
reset role;

select is(has_function_privilege('anon', 'public.rs_reclamar_llave(text)', 'execute'), false, 'L6 anon no reclama llaves');
select is(has_function_privilege('anon', 'public.rs_mi_llave()', 'execute'), false, 'L7 anon no pide su llave');

-- 2. Revocar y reclamar otra llave
update privado.llaves_acceso set activa = false where codigo = 'RS-LOCA-LACT-0001';
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000c0001'), true, 'L8 revocar la llave la deja sin acceso');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000c0001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000c0001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('role', 'authenticated', true);
select is(public.rs_mi_llave(), 'RS-LOCA-LACT-0001', 'L9 rs_mi_llave da la llave de la cuenta');
select is(public.rs_reclamar_llave('RS-LOCA-LAPA-0003'), false, 'L10 no se puede reclamar una llave apagada');
select is(public.rs_reclamar_llave('RS-LOCA-LNUE-0002'), true, 'L11 se reclama una llave libre');
select throws_ok(
  $$update public.perfiles set baneado = true, baneo_motivo = 'Llave revocada' where id = '00000000-0000-0000-0000-0000000c0001'$$,
  'P0001', null, 'L12 el estudiante sigue sin poder banearse ni desbanearse a mano');
reset role;
select set_config('request.jwt.claim.role', '', true);
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claim.sub', '', true);

select is(privado.rs_baneado('00000000-0000-0000-0000-0000000c0001'), false, 'L13 con la llave nueva vuelve el acceso');
select is((select usos from privado.llaves_acceso where codigo = 'RS-LOCA-LNUE-0002'), 1, 'L14 la llave nueva quedo gastada');

select * from finish();
rollback;
