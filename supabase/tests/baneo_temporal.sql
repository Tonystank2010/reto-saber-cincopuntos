-- =====================================================================
-- PRUEBA PGTAP DE 20261211130000_baneo_temporal.sql
-- supabase/tests/baneo_temporal.sql
--
-- COMO CORRERLA: solo en Postgres local o desechable, nunca en produccion:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/baneo_temporal.sql
-- Requiere todas las migraciones de supabase/migrations/ aplicadas en orden.
-- Resultado esperado: 16 pruebas, todas "ok". Todo se deshace al final.
-- =====================================================================

begin;
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000b0001', 'temporal@ejemplo.test', '{"nombre":"Temporal","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000b0002', 'vencido@ejemplo.test',  '{"nombre":"Vencido","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000b0003', 'conllave@ejemplo.test', '{"nombre":"ConLlave","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000b0004', 'otra@ejemplo.test',     '{"nombre":"Otra","grado":"11"}');
insert into public.progreso (user_id, datos) values ('00000000-0000-0000-0000-0000000b0001', '{"xp":1}');

-- 1. Regla del baneo con fecha (como duena, desde el SQL Editor)
update public.perfiles set baneado = true, baneado_hasta = now() + interval '3 days', baneo_motivo = 'Prueba'
 where id = '00000000-0000-0000-0000-0000000b0001';
update public.perfiles set baneado = true, baneado_hasta = now() - interval '1 hour'
 where id = '00000000-0000-0000-0000-0000000b0002';
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000b0001'), true,  'B1 baneo con fecha futura esta activo');
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000b0002'), false, 'B2 baneo con fecha pasada ya no cuenta');
update public.perfiles set baneado_hasta = null where id = '00000000-0000-0000-0000-0000000b0002';
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000b0002'), true,  'B3 baneo sin fecha es indefinido');
update public.perfiles set baneado = false where id = '00000000-0000-0000-0000-0000000b0002';
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000b0004'), false, 'B4 cuenta sin baneo no esta baneada');

-- 2. rs_mi_baneo: el baneado se entera de su baneo aunque la RLS le oculte su perfil
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b0001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000b0001', true);
select set_config('role', 'authenticated', true);
select is((select count(*) from public.perfiles), 0::bigint, 'B5 el baneado no lee perfiles (RLS)');
select is((select count(*) from public.progreso), 0::bigint, 'B6 el baneado no lee su progreso (RLS)');
select is((select baneado from public.rs_mi_baneo()), true, 'B7 rs_mi_baneo dice que esta baneado');
select is((select motivo from public.rs_mi_baneo()), 'Prueba', 'B8 rs_mi_baneo da el motivo');
select ok((select hasta from public.rs_mi_baneo()) > now() + interval '2 days', 'B9 rs_mi_baneo da la fecha de fin');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b0004","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000b0004', true);
select set_config('request.jwt.claim.role', 'authenticated', true); -- auth.role() del Postgres local lee esta clave
select set_config('role', 'authenticated', true);
select is((select baneado from public.rs_mi_baneo()), false, 'B10 una cuenta sin baneo recibe baneado = false');
select throws_ok(
  $$update public.perfiles set baneado_hasta = now() + interval '1 day' where id = '00000000-0000-0000-0000-0000000b0004'$$,
  'P0001', null, 'B11 el estudiante no puede ponerse ni quitarse fecha de baneo');
reset role;
select set_config('request.jwt.claim.role', '', true);
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claim.sub', '', true);

select is(has_function_privilege('anon', 'public.rs_mi_baneo()', 'execute'), false, 'B12 anon no puede llamar rs_mi_baneo');

-- 3. Llave revocada: la cuenta creada con ella queda sin acceso; al reactivarla vuelve
insert into privado.llaves_acceso (codigo, usos_max, usos) values ('RS-REVO-CADA-0001', 1, 1);
insert into privado.llaves_usos (user_id, codigo) values ('00000000-0000-0000-0000-0000000b0003', 'RS-REVO-CADA-0001');
update privado.llaves_acceso set activa = false where codigo = 'RS-REVO-CADA-0001';
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000b0003'), true, 'B13 revocar la llave banea la cuenta creada con ella');
select is((select baneo_motivo from public.perfiles where id = '00000000-0000-0000-0000-0000000b0003'), 'Llave revocada',
  'B14 el motivo queda como Llave revocada');
update privado.llaves_acceso set activa = true where codigo = 'RS-REVO-CADA-0001';
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000b0003'), false, 'B15 reactivar la llave devuelve el acceso');
delete from privado.llaves_acceso where codigo = 'RS-REVO-CADA-0001';
select is(privado.rs_baneado('00000000-0000-0000-0000-0000000b0003'), true, 'B16 borrar la llave tambien quita el acceso');

select * from finish();
rollback;
