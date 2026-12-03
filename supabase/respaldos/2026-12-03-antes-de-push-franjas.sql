-- =====================================================================
-- RESPALDO (sin datos) antes de 20261203100000_push_franjas.sql
-- Tomado el 2026-12-03 con lecturas (pg_get_functiondef y cron.job).
-- El plan Free de Supabase no tiene backups; esta migracion no toca
-- tablas ni datos, solo la funcion rs_push_racha y los jobs de avisos.
--
-- Uso: si los avisos fallan despues de la migracion, pegar este archivo
-- completo en el SQL Editor. Deja todo como estaba: un solo aviso diario
-- de racha a las 00:00 UTC (7 p. m. de Colombia).
-- =====================================================================

begin;

-- Quitar los jobs nuevos y el horario nuevo de la racha
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job
               where jobname in ('rs-push-manana', 'rs-push-tarde', 'rs-racha-diaria') loop
    perform cron.unschedule(v_id);
  end loop;
end $$;

-- Funcion original (tal como estaba en produccion)
CREATE OR REPLACE FUNCTION public.rs_push_racha()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault', 'extensions'
AS $function$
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
$function$;

revoke execute on function public.rs_push_racha() from public, anon, authenticated;
drop function if exists public.rs_push_franja(text);

-- Job original
select cron.schedule('rs-racha-diaria', '0 0 * * *', $$ select public.rs_push_racha(); $$);

commit;
