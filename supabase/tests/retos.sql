-- =====================================================================
-- M15 (plan del 13 de diciembre de 2026) + CORRECTIVA DEL ISSUE #317
-- PRUEBA PGTAP DE LA TABLA retos Y SUS TRANSICIONES
-- supabase/tests/retos.sql
--
-- Que verifica (sobre 20261214100000_retos.sql y la correctiva
-- 20261214120000_retos_transiciones.sql):
--   1. La tabla public.retos existe, con RLS activado y sus 3 CHECK.
--   2. Las 3 politicas RLS existen, son para authenticated y comparan
--      con (select auth.uid()); la de INSERT exige estado 'pendiente'
--      y vencimiento realista; la unica de UPDATE es del retado.
--   3. anon no ve ninguna fila y las funciones de privado no son
--      ejecutables por anon ni authenticated.
--   4. El trigger privado.rs_retos_proteger() (definer, search_path
--      vacia) protege los campos inmutables y las transiciones.
--   5. Como authenticated: A crea un reto pendiente para B; no puede
--      crear uno aceptado/respondido, con vencimiento arbitrario o
--      donde rete otro a nombre de terceros; no puede cambiar su reto
--      por UPDATE. B acepta una vez y solo antes del vencimiento; no
--      puede cambiar campos inmutables ni responder dos veces. Un
--      tercero no ve ni puede tocar retos ajenos.
--   6. El chequeo de indices del bloque VERIFICACION levanta excepcion
--      si falta cualquiera de los dos indices.
--   7. Limpieza: un pendiente vencido queda 'caducado' y un terminado
--      con mas de 24 horas se borra.
--
-- COMO CORRERLA (persona duena):
--   - UNICAMENTE contra Supabase local o una instancia desechable; NUNCA
--     contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/retos.sql
--   - Requiere haber aplicado antes TODAS las migraciones de
--     supabase/migrations/ en orden (incluidas la 20261214100000 y la
--     correctiva 20261214120000).
--   - Resultado esperado: 35 pruebas, todas "ok". Todo se deshace al
--     final (rollback).
-- =====================================================================

begin;
-- Ayuda de la prueba (se deshace con el rollback): cuenta las filas que un UPDATE logra cambiar
-- con los derechos del rol actual (un UPDATE no puede ir dentro de una subconsulta).
create function public.rs_t_upd(c text, e text) returns bigint
language plpgsql as $f$
declare n bigint;
begin
  update public.retos set estado = e, respondido = now() where codigo = c;
  get diagnostics n = row_count;
  return n;
end
$f$;

-- El registro exige llave; estas pruebas crean usuarios directo (se deshace al final)
do $$ begin if exists (select 1 from pg_trigger where tgname = 'on_auth_user_llave') then
  execute 'alter table auth.users disable trigger on_auth_user_llave'; end if; end $$;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(35);

-- ---------------------------------------------------------------------
-- 0) ESTRUCTURA Y DISENO
-- ---------------------------------------------------------------------
select ok(
  to_regclass('public.retos') is not null,
  'R1 existe la tabla public.retos');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.retos'::regclass),
  'R2 RLS activado en public.retos');

select is(
  (select count(*) from pg_constraint
    where conrelid = 'public.retos'::regclass
      and conname in ('retos_estado_check', 'retos_codigo_check', 'retos_participantes_check')),
  3::bigint,
  'R3 los tres CHECK (estado, codigo, participantes) existen');

select is(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos'
      and cmd in ('SELECT', 'INSERT', 'UPDATE')
      and roles::text like '%authenticated%'),
  3::bigint,
  'R4 las 3 politicas existen y son para authenticated');

select ok(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos'
      and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~* 'select auth\.uid\(\)') = 3,
  'R5 las politicas comparan con (select auth.uid())');

select is(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos' and cmd = 'DELETE'),
  0::bigint,
  'R6 nadie borra retos desde la API (sin politica DELETE)');

-- ---------------------------------------------------------------------
-- 1) FUNCIONES DE PRIVADO
-- ---------------------------------------------------------------------
select ok(
  to_regprocedure('privado.rs_limpiar_retos()') is not null,
  'R7 existe privado.rs_limpiar_retos()');

select is(
  (select prosecdef from pg_proc
    where proname = 'rs_limpiar_retos' and pronamespace = 'privado'::regnamespace),
  true,
  'R8 privado.rs_limpiar_retos es SECURITY DEFINER');

select is(
  (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
    where proname = 'rs_limpiar_retos' and pronamespace = 'privado'::regnamespace),
  '',
  'R9 la search_path de privado.rs_limpiar_retos queda vacia');

select ok(
  not has_function_privilege('anon', 'privado.rs_limpiar_retos()', 'execute'),
  'R10 anon no puede ejecutar privado.rs_limpiar_retos');

select ok(
  not has_function_privilege('authenticated', 'privado.rs_limpiar_retos()', 'execute'),
  'R11 authenticated no puede ejecutar privado.rs_limpiar_retos');

-- ---------------------------------------------------------------------
-- 1b) TRIGGER DE TRANSICIONES (correctiva del issue 317)
-- ---------------------------------------------------------------------
select ok(
  exists (select 1 from pg_trigger
    where tgrelid = 'public.retos'::regclass
      and tgname = 'retos_proteger_update'
      and not tgisinternal),
  'R12 existe el trigger retos_proteger_update en public.retos');

select is(
  (select prosecdef from pg_proc
    where proname = 'rs_retos_proteger' and pronamespace = 'privado'::regnamespace),
  true,
  'R13 privado.rs_retos_proteger es SECURITY DEFINER');

select is(
  (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
    where proname = 'rs_retos_proteger' and pronamespace = 'privado'::regnamespace),
  '',
  'R14 la search_path de privado.rs_retos_proteger queda vacia');

select ok(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos'
      and cmd = 'INSERT'
      and coalesce(with_check, '') like '%estado = ''pendiente''%') = 1,
  'R15 la politica de INSERT exige estado pendiente');

select is(
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'retos'
      and cmd = 'UPDATE' and policyname = 'retos_responder_retado'),
  1::bigint,
  'R16 la unica politica de UPDATE es del retado (retos_responder_retado)');

-- ---------------------------------------------------------------------
-- 2) FIXTURES Y RLS COMO authenticated
--    A reta a B; C es un tercero ajeno a los retos.
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000d0001', 'retador@ejemplo.test',  '{"nombre":"Retador","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000d0002', 'retado@ejemplo.test',   '{"nombre":"Retado","grado":"11"}'),
  ('00000000-0000-0000-0000-0000000d0003', 'tercero@ejemplo.test',  '{"nombre":"Tercero","grado":"11"}');

-- anon no ve nada (RLS sin politica para anon)
select set_config('role', 'anon', true);
select is(
  (select count(*) from public.retos),
  0::bigint,
  'R17 anon no ve ningun reto');
reset role;

-- A (retador) crea un reto pendiente contra B: permitido (vence por
-- defecto en 60 segundos, dentro de la ventana de 5 minutos)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0001', true);
select set_config('role', 'authenticated', true);

select lives_ok(
  $$insert into public.retos (retador, retado, codigo)
      values ('00000000-0000-0000-0000-0000000d0001',
              '00000000-0000-0000-0000-0000000d0002', 'rs63test01')$$,
  'R18 A puede crear un reto pendiente donde el reta');

-- A no puede crear un reto a nombre de otro retador
select throws_ok(
  $$insert into public.retos (retador, retado, codigo)
      values ('00000000-0000-0000-0000-0000000d0002',
              '00000000-0000-0000-0000-0000000d0003', 'rs63test02')$$,
  '42501', null,
  'R19 A no puede crear un reto con otro retador (RLS con with check)');

-- B no puede ser retado y retador a la vez
select throws_ok(
  $$insert into public.retos (retador, retado, codigo)
      values ('00000000-0000-0000-0000-0000000d0001',
              '00000000-0000-0000-0000-0000000d0001', 'rs63test03')$$,
  '42501', null,
  'R20 no se puede retar a uno mismo (la RLS lo bloquea antes que el CHECK retos_participantes_check)');

-- A no puede insertar un reto que ya nace aceptado o respondido
select throws_ok(
  $$insert into public.retos (retador, retado, codigo, estado, respondido)
      values ('00000000-0000-0000-0000-0000000d0001',
              '00000000-0000-0000-0000-0000000d0002', 'rs63test04', 'aceptado', now())$$,
  '42501', null,
  'R21 A no puede insertar un reto que ya nace aceptado o respondido');

-- A no puede insertar un reto con vencimiento arbitrario (el diseno usa 60 s)
select throws_ok(
  $$insert into public.retos (retador, retado, codigo, vence)
      values ('00000000-0000-0000-0000-0000000d0001',
              '00000000-0000-0000-0000-0000000d0002', 'rs63test05', now() + interval '1 day')$$,
  '42501', null,
  'R22 A no puede insertar un reto con vencimiento arbitrario');

-- A ve su reto; el tercero no lo ve
select is(
  (select count(*) from public.retos where codigo = 'rs63test01'),
  1::bigint,
  'R23 A ve el reto que creo');

reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0003","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0003', true);
select set_config('role', 'authenticated', true);

select is(
  (select count(*) from public.retos where codigo = 'rs63test01'),
  0::bigint,
  'R24 un tercero no ve el reto ajeno');

-- ---------------------------------------------------------------------
-- 3) TRANSICIONES Y CAMPOS EDITABLES (issue 317)
-- ---------------------------------------------------------------------
-- El retador no tiene politica de UPDATE: no cambia nada (0 filas)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0001', true);
select set_config('role', 'authenticated', true);

select is(
  public.rs_t_upd('rs63test01', 'aceptado'),
  0::bigint,
  'R25 el retador no puede aceptar/rechazar ni cambiar su reto por UPDATE');

select is(
  (select estado from public.retos where codigo = 'rs63test01'),
  'pendiente',
  'R26 el reto sigue pendiente tras el intento del retador');

-- El retado responde un reto pendiente y no vencido: permitido
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0002","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0002', true);
select set_config('role', 'authenticated', true);

select lives_ok(
  $$update public.retos set estado = 'aceptado', respondido = now()
     where codigo = 'rs63test01'$$,
  'R27 el retado puede aceptar un reto pendiente dirigido a el');

select is(
  (select estado from public.retos where codigo = 'rs63test01'),
  'aceptado',
  'R28 el reto queda aceptado');

select is(
  public.rs_t_upd('rs63test01', 'rechazado'),
  0::bigint,
  'R29 el retado no puede responder dos veces (ya no esta pendiente)');

reset role;

-- Segundo reto A->B pendiente, creado como postgres para la prueba
insert into public.retos (retador, retado, codigo) values
  ('00000000-0000-0000-0000-0000000d0001', '00000000-0000-0000-0000-0000000d0002', 'rs63test06');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0002","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0002', true);
select set_config('role', 'authenticated', true);

select throws_ok(
  $$update public.retos set estado = 'aceptado', respondido = now(),
       vence = now() + interval '1 hour'
     where codigo = 'rs63test06'$$,
  'P0001', 'solo se puede cambiar el estado y la fecha de respuesta de un reto',
  'R30 el retado no puede cambiar campos inmutables en la misma respuesta (trigger)');

-- Un tercero no puede responder ni cambiar el reto ajeno (0 filas)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0003","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0003', true);
select set_config('role', 'authenticated', true);

select is(
  public.rs_t_upd('rs63test06', 'aceptado'),
  0::bigint,
  'R31 un tercero no puede responder ni cambiar el reto ajeno');

reset role;

-- Reto pendiente YA VENCIDO, insertado directo (los insert no pasan por el trigger)
insert into public.retos (retador, retado, codigo, vence) values
  ('00000000-0000-0000-0000-0000000d0001', '00000000-0000-0000-0000-0000000d0002',
   'rs63test07', now() - interval '1 minute');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000d0002","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000d0002', true);
select set_config('role', 'authenticated', true);

select is(
  public.rs_t_upd('rs63test07', 'aceptado'),
  0::bigint,
  'R32 el retado no puede responder un reto vencido');

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------
-- 4) EL CHEQUEO DE INDICES DETECTA UN INDICE FALTANTE (issue 317)
-- ---------------------------------------------------------------------
drop index retos_pendientes_idx;

select throws_ok(
  $$do $do$ begin
    if (select count(*) from pg_indexes
         where schemaname = 'public' and tablename = 'retos'
           and indexname in ('retos_pendientes_idx', 'retos_limpieza_idx')) < 2 then
      raise exception 'VERIFICACION: faltan los indices de retos';
    end if;
  end $do$ $$,
  'P0001', 'VERIFICACION: faltan los indices de retos',
  'R33 el chequeo de indices del bloque VERIFICACION levanta excepcion si falta uno');

create index retos_pendientes_idx on public.retos (retado, vence) where estado = 'pendiente';

-- ---------------------------------------------------------------------
-- 5) LIMPIEZA DE RETOS VENCIDOS (como postgres, la funcion es definer)
--    El trigger permite a la llamada interna (sin claims) pasar un
--    pendiente a 'caducado'; el resto de transiciones internas se
--    rechazan.
-- ---------------------------------------------------------------------
select privado.rs_limpiar_retos();

select is(
  (select estado from public.retos where codigo = 'rs63test07'),
  'caducado',
  'R34 un pendiente vencido queda caducado');

insert into public.retos (retador, retado, codigo, estado, respondido, creado) values
  ('00000000-0000-0000-0000-0000000d0001', '00000000-0000-0000-0000-0000000d0002',
   'rs63viejo', 'rechazado', now() - interval '2 days', now() - interval '2 days');

select privado.rs_limpiar_retos();

select is(
  (select count(*) from public.retos where codigo = 'rs63viejo'),
  0::bigint,
  'R35 un terminado con mas de 24 horas se borra');

select * from finish();
rollback;
