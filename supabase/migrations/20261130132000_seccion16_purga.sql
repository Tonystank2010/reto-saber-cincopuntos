-- =====================================================================
-- M3.2 (plan de agentes) - SECCION 16 DEL SCHEMA: PURGA AUTOMATICA (v74)
-- Aplica la parte pendiente en produccion de supabase/schema.sql
-- (seccion 16, RETENCION Y LIMPIEZA): funcion rs_purgar() y job diario
-- rs-purga (05:30 UTC). Cumple la minimizacion de datos de la Ley 1581
-- de 2012 (art. 4 lit. e) declarada en la politica de privacidad:
--   - duelos terminados con mas de 30 dias: se borran.
--   - auditoria con mas de 180 dias (6 meses): se borra.
-- SECURITY DEFINER: borra aunque las politicas RLS no autoricen al rol
-- del cron. Idempotente (reprogramar no duplica el job).
--
-- PASO MANUAL PREVIO: backup (Database > Backups, H3 del plan).
-- Requiere pg_cron (aplicar primero 20261130131000_seccion15).
-- =====================================================================

create or replace function public.rs_purgar()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.duelos
   where estado = 'fin'
     and actualizado < now() - interval '30 days';
  delete from public.auditoria
   where creado < now() - interval '180 days';
end;
$$;

-- reprograma sin duplicar (borra el job anterior si existia)
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job where jobname = 'rs-purga' loop
    perform cron.unschedule(v_id);
  end loop;
end $$;
select cron.schedule('rs-purga', '30 5 * * *', $$ select public.rs_purgar(); $$);

-- Revision de supervision: por defecto Postgres concede EXECUTE a PUBLIC sobre
-- toda funcion nueva; sin esto, cualquier visitante sin sesion podria disparar
-- la purga destructiva por REST (/rest/v1/rpc/rs_purgar). El cron corre como el
-- rol que programo el job (postgres) y no se ve afectado.
revoke execute on function public.rs_purgar() from public, anon, authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--   select jobname, schedule, active from cron.job;
--     -> debe listar rs-purga ('30 5 * * *', activo) y rs-racha-diaria
--   select public.rs_purgar();
--     -> no debe fallar
--   select has_function_privilege('anon', 'public.rs_purgar()', 'execute'),
--          has_function_privilege('authenticated', 'public.rs_purgar()', 'execute');
--     -> false, false (solo el cron/postgres puede dispararla)
--   select count(*) from public.duelos where estado='fin'
--     and actualizado < now() - interval '30 days';   -> 0 tras la purga
--   select count(*) from public.auditoria
--     where creado < now() - interval '180 days';     -> 0 tras la purga
-- =====================================================================
