-- =====================================================================
-- M3.1 (plan de agentes) - SECCION 15 DEL SCHEMA: PUSH DE RACHA (v71)
-- Aplica la parte pendiente en produccion de supabase/schema.sql
-- (seccion 15, NOTIFICACIONES AUTOMATICAS): extensiones pg_cron y
-- pg_net, funcion rs_push_racha() y job diario rs-racha-diaria.
-- El job llama a la Edge Function enviar-push a las 19:00 de Colombia
-- (00:00 UTC) para avisar a quien tiene la racha en peligro.
--
-- PASO MANUAL PREVIO (una sola vez, persona duena):
--   1. Backup: Database > Backups (H3 del plan).
--   2. Guardar la service_role en el Vault (NUNCA en el repo):
--        select vault.create_secret('PEGAR_SERVICE_ROLE_KEY','rs_service_role');
--   3. La Edge Function enviar-push debe estar desplegada (ya lo esta, v1).
--
-- Nota pg_cron: crear la extension por migracion puede dejar los grants
-- a medias (supabase/cli#1591). Si el job no corre, activar pg_cron y
-- pg_net en Database > Extensions del dashboard y re-ejecutar.
-- =====================================================================

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create or replace function public.rs_push_racha()
returns void
language plpgsql
security definer
set search_path = public, vault, extensions
as $$
declare
  v_key text;
begin
  select decrypted_secret into v_key
    from vault.decrypted_secrets
   where name = 'rs_service_role'
   limit 1;
  if v_key is null then
    return; -- sin secreto configurado, no hace nada (no falla el cron)
  end if;
  perform net.http_post(
    url := 'https://ifvfqjveresbgrupfqae.supabase.co/functions/v1/enviar-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body := jsonb_build_object('tipo', 'racha')
  );
end;
$$;

-- reprograma sin duplicar (borra el job anterior si existia)
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job where jobname = 'rs-racha-diaria' loop
    perform cron.unschedule(v_id);
  end loop;
end $$;
select cron.schedule('rs-racha-diaria', '0 0 * * *', $$ select public.rs_push_racha(); $$);

-- Revision de supervision: por defecto Postgres concede EXECUTE a PUBLIC sobre
-- toda funcion nueva; sin esto, cualquier visitante sin sesion podria disparar
-- el aviso masivo de racha por REST (/rest/v1/rpc/rs_push_racha). El cron corre
-- como el rol que programo el job (postgres) y no se ve afectado.
revoke execute on function public.rs_push_racha() from public, anon, authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--   select jobname, schedule, active from cron.job;
--     -> debe listar rs-racha-diaria ('0 0 * * *', activo)
--   select name from vault.decrypted_secrets where name='rs_service_role';
--     -> debe existir (paso manual 2); si falta, el job corre pero no envia
--        nada (rs_push_racha sale sin error).
--   select public.rs_push_racha();
--     -> no debe fallar; con secreto configurado dispara la Edge Function.
--   select has_function_privilege('anon', 'public.rs_push_racha()', 'execute'),
--          has_function_privilege('authenticated', 'public.rs_push_racha()', 'execute');
--     -> false, false (solo el cron/postgres puede dispararla)
-- =====================================================================
