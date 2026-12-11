-- =====================================================================
-- PRUEBA PGTAP DE 20261211100000_llaves_y_acudientes.sql
-- supabase/tests/llaves_acudientes.sql
--
-- COMO CORRERLA: solo en Postgres local o desechable, nunca en produccion:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/llaves_acudientes.sql
-- Requiere todas las migraciones de supabase/migrations/ aplicadas en orden.
-- Resultado esperado: 27 pruebas, todas "ok".
-- =====================================================================

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(27);

-- Llaves de prueba: una de un uso, una vencida, una desactivada y una de dos usos
insert into privado.llaves_acceso (codigo, usos_max, vence, activa) values
  ('RS-AAAA-BBBB-CCCC', 1, null, true),
  ('RS-VENC-IDAA-0000', 1, now() - interval '1 day', true),
  ('RS-APAG-ADAA-0000', 1, null, false),
  ('RS-DOSU-SOSA-0000', 2, null, true);

-- 1. rs_llave_valida: true/false sin gastar
select is(public.rs_llave_valida('RS-AAAA-BBBB-CCCC'), true, 'L1 una llave nueva sirve');
select is(public.rs_llave_valida('rs-aaaa-bbbb-cccc'), true, 'L2 no importan mayusculas ni espacios');
select is(public.rs_llave_valida('RS-VENC-IDAA-0000'), false, 'L3 una llave vencida no sirve');
select is(public.rs_llave_valida('RS-APAG-ADAA-0000'), false, 'L4 una llave desactivada no sirve');
select is(public.rs_llave_valida('RS-NOEX-ISTE-0000'), false, 'L5 una llave inexistente no sirve');
select is(public.rs_llave_valida(repeat('A', 200)), false, 'L6 un texto largo no sirve');
select is((select usos from privado.llaves_acceso where codigo = 'RS-AAAA-BBBB-CCCC'), 0,
  'L7 comprobar la llave no la gasta');

-- 2. Registro (trigger BEFORE INSERT en auth.users)
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-00000000aa01', 'sinllave@ejemplo.test', '{"nombre":"Sin"}')$$,
  'P0001', null, 'L8 sin llave no se puede registrar');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-00000000aa02', 'vencida@ejemplo.test', '{"llave":"RS-VENC-IDAA-0000"}')$$,
  'P0001', null, 'L9 con llave vencida no se puede registrar');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000aa03', 'buena@ejemplo.test', '{"nombre":"Buena","grado":"11.º","llave":"rs-aaaa-bbbb-cccc"}');
select is((select count(*)::int from public.perfiles where id = '00000000-0000-0000-0000-00000000aa03'), 1,
  'L10 con llave valida se registra y nace su perfil');
select is((select usos from privado.llaves_acceso where codigo = 'RS-AAAA-BBBB-CCCC'), 1, 'L11 la llave queda gastada');
select is((select raw_user_meta_data ? 'llave' from auth.users where id = '00000000-0000-0000-0000-00000000aa03'), false,
  'L12 la llave no queda en los metadatos del usuario');
select is((select codigo from privado.llaves_usos where user_id = '00000000-0000-0000-0000-00000000aa03'), 'RS-AAAA-BBBB-CCCC',
  'L13 queda anotado que llave uso');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-00000000aa04', 'segunda@ejemplo.test', '{"llave":"RS-AAAA-BBBB-CCCC"}')$$,
  'P0001', null, 'L14 una llave de un uso no sirve dos veces');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000aa05', 'dos1@ejemplo.test', '{"llave":"RS-DOSU-SOSA-0000"}'),
  ('00000000-0000-0000-0000-00000000aa06', 'dos2@ejemplo.test', '{"llave":"RS-DOSU-SOSA-0000"}');
select is((select usos from privado.llaves_acceso where codigo = 'RS-DOSU-SOSA-0000'), 2, 'L15 una llave de dos usos registra dos cuentas');

insert into privado.correos_permitidos (correo) values ('amano@ejemplo.test');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000aa07', 'amano@ejemplo.test', '{}');
select is((select count(*)::int from public.perfiles where id = '00000000-0000-0000-0000-00000000aa07'), 1,
  'L16 un correo permitido se registra sin llave');

-- 3. Menores: correo del acudiente obligatorio
insert into privado.correos_permitidos (correo) values ('menor1@ejemplo.test'), ('menor2@ejemplo.test');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-00000000aa08', 'menor1@ejemplo.test', '{"menor":"true"}')$$,
  'P0001', null, 'A1 un menor sin correo de acudiente no se registra');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000aa09', 'menor2@ejemplo.test', '{"nombre":"Menor","grado":"10.º","menor":"true","acudiente":"Mama@Ejemplo.test"}');
select is((select correo from privado.acudientes where estudiante = '00000000-0000-0000-0000-00000000aa09'), 'mama@ejemplo.test',
  'A2 el acudiente queda guardado (en minusculas)');

-- Progreso del menor: 3 dias esta semana, 20 respuestas, 15 aciertos
insert into public.progreso (user_id, datos) values ('00000000-0000-0000-0000-00000000aa09',
  jsonb_build_object('users', jsonb_build_object('menor2@ejemplo.test', jsonb_build_object(
    'ok', 15, 'tot', 20, 'examen', 'Saber 11',
    'dd', jsonb_build_array(current_date::text, (current_date - 1)::text, (current_date - 2)::text, (current_date - 30)::text)))))
on conflict (user_id) do update set datos = excluded.datos;

-- 4. Panel del acudiente (anon con el token)
set local role anon;
select is((public.rs_panel_acudiente(gen_random_uuid())), null, 'A3 un token inventado no muestra nada');
reset role;
select set_config('rs.tok', (select token::text from privado.acudientes where estudiante = '00000000-0000-0000-0000-00000000aa09'), true);
set local role anon;
select is((public.rs_panel_acudiente(current_setting('rs.tok')::uuid))->>'dias_7', '3', 'A4 el panel cuenta 3 dias de practica en 7 dias');
select is((public.rs_panel_acudiente(current_setting('rs.tok')::uuid)) ? 'correo', false, 'A5 el panel no devuelve correos');
select is(public.rs_acudiente_responder(current_setting('rs.tok')::uuid, true), true, 'A6 el acudiente autoriza con su token');
reset role;

-- 5. Resumen semanal: solo service_role
select throws_ok($$set local role authenticated; select * from public.rs_resumen_acudientes(false)$$,
  '42501', null, 'A7 un usuario normal no puede pedir el resumen de acudientes');
reset role;
select is((select aciertos from public.rs_resumen_acudientes(true) where correo = 'mama@ejemplo.test'), 15,
  'A8 el resumen trae los aciertos de la semana y guarda la foto');

-- 6. Patron de seguridad: los envoltorios publicos no son SECURITY DEFINER y anon
--    no puede ejecutar ninguna otra funcion de privado
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef and p.proname in
  ('rs_llave_valida','rs_panel_acudiente','rs_acudiente_responder','rs_resumen_acudientes')), 0,
  'S1 los cuatro envoltorios publicos son SECURITY INVOKER');
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'privado' and has_function_privilege('anon', p.oid, 'execute')
    and p.proname <> 'rs_llave_estado_datos'), -- la agrega 20261211140000 (llave local)
  array['rs_acudiente_responder_datos','rs_llave_sirve','rs_panel_acudiente_datos'],
  'S2 anon solo ejecuta las tres funciones de privado del formulario y del panel');
select is((select count(*)::int from information_schema.role_table_grants
  where table_schema = 'privado' and grantee in ('anon','authenticated','PUBLIC')), 0,
  'S3 ninguna tabla de privado tiene permisos para anon, authenticated o public');

select * from finish();
rollback;
