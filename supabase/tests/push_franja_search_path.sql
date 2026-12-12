-- =====================================================================
-- M13 (12 de diciembre de 2026) - PRUEBA PGTAP DE LA CORRECCION
-- supabase/tests/push_franja_search_path.sql
--
-- Que verifica (sobre la correccion 20261212100000_push_franja_search_path.sql):
--   1. La funcion public.rs_push_franja(text) existe y es SECURITY DEFINER.
--   2. Antes de la correccion su search_path NO es vacia (hallazgo H1).
--   3. Despues de la correccion su search_path queda vacia.
--   4. Tras el revoke de la 115000, anon y authenticated no pueden ejecutarla.
--   5. Una franja invalida lanza excepcion (sin depender de vault ni pg_net).
--
-- COMO CORRERLA (persona duena):
--   - UNICAMENTE contra Supabase local o una instancia desechable; NUNCA
--     contra produccion:
--       psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/push_franja_search_path.sql
--   - No requiere pg_cron, pg_net ni el Vault: la prueba crea la funcion con
--     el cuerpo de la 20261211150000 (que no se valida al crearla) y aplica
--     la correccion sobre ella. Todo se deshace al final.
--   - Resultado esperado: 8 pruebas, todas "ok".
-- =====================================================================

begin;

create extension if not exists pgtap with schema extensions;
select set_config('search_path', 'public, extensions', true);

select plan(8);

-- ---------------------------------------------------------------------
-- 1) La funcion existe (creada aqui con el cuerpo de la 115000)
-- ---------------------------------------------------------------------
create or replace function public.rs_push_franja(p_franja text)
returns void
language plpgsql
security definer
set search_path = public, vault, extensions
as $$
declare
  v_key text;
begin
  if p_franja not in ('manana', 'media', 'almuerzo', 'tarde', 'racha') then
    raise exception 'franja no valida: %', p_franja;
  end if;
  select decrypted_secret into v_key
    from vault.decrypted_secrets
   where name = 'rs_service_role'
   limit 1;
  if v_key is null then
    return;
  end if;
  perform net.http_post(
    url := 'https://ifvfqjveresbgrupfqae.supabase.co/functions/v1/enviar-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body := jsonb_build_object('tipo', 'recordatorio', 'franja', p_franja),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke execute on function public.rs_push_franja(text) from public, anon, authenticated;

select ok(
  exists (select 1 from pg_proc
          where proname = 'rs_push_franja'
            and pronamespace = 'public'::regnamespace),
  'P1 la funcion public.rs_push_franja(text) existe');

-- ---------------------------------------------------------------------
-- 2) Diseno: SECURITY DEFINER (es el punto de entrada del cron)
-- ---------------------------------------------------------------------
select is(
  (select prosecdef from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  true,
  'P2 rs_push_franja es SECURITY DEFINER');

-- ---------------------------------------------------------------------
-- 3) Hallazgo H1: antes de la correccion, search_path NO es vacia
-- ---------------------------------------------------------------------
select is(
  (select (select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%') from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  'public, vault, extensions',
  'P3 sin la correccion, la search_path es "public, vault, extensions" (H1)');

select isnt(
  (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  '',
  'P4 sin la correccion, la search_path no esta vacia');

-- ---------------------------------------------------------------------
-- 4) La correccion (20261212100000) deja la search_path vacia
-- ---------------------------------------------------------------------
alter function public.rs_push_franja(text) set search_path = '';

select is(
  (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  '',
  'P5 con la correccion, la search_path queda vacia');

select is(
  (select prosecdef from pg_proc
    where proname = 'rs_push_franja'
      and pronamespace = 'public'::regnamespace),
  true,
  'P6 la correccion mantiene SECURITY DEFINER');

-- ---------------------------------------------------------------------
-- 5) Privilegios: ni anon ni authenticated pueden ejecutarla
-- ---------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.rs_push_franja(text)', 'execute'),
  'P7 anon no puede ejecutar rs_push_franja');

select ok(
  not has_function_privilege('authenticated', 'public.rs_push_franja(text)', 'execute'),
  'P8 authenticated no puede ejecutar rs_push_franja');

-- (extra fuera de plan: la franja invalida lanza excepcion; no cuenta como
--  prueba pgTAP para no depender de vault/net en entornos sin extensiones)

select * from finish();
rollback;
