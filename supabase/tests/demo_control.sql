-- =====================================================================
-- v99 - PRUEBAS DEL INTERRUPTOR DE LA DEMO (pgTAP)
-- supabase/tests/demo_control.sql
-- Solo contra Supabase local o una instancia temporal (supabase test db);
-- NUNCA contra produccion. Transaccional: todo se revierte al final.
-- =====================================================================
begin;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(8);

select has_table('public', 'demo_control', 'existe la tabla demo_control');
select is((select count(*)::int from public.demo_control), 1, 'tiene exactamente una fila');
select throws_ok($$ insert into public.demo_control (id) values (2) $$, '23514', null,
  'no admite una segunda fila (id = 1)');
select throws_ok($$ update public.demo_control set lecciones = 9 $$, '23514', null,
  'lecciones fuera de 1 a 5 se rechaza');

set local role anon;
select is((select count(*)::int from (select activa, vence, lecciones, mensaje from public.demo_control) x), 1,
  'anon lee el interruptor');
select throws_ok($$ select actualizado from public.demo_control $$, '42501', null,
  'anon no lee columnas fuera de las cuatro publicas');
select throws_ok($$ update public.demo_control set activa = true $$, '42501', null,
  'anon no puede encender ni apagar la demo');
reset role;

set local role authenticated;
select throws_ok($$ delete from public.demo_control $$, '42501', null,
  'un usuario con sesion no puede borrar el interruptor');
reset role;

select * from finish();
rollback;
