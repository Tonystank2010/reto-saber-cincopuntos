-- =====================================================================
-- 11 de diciembre de 2026 - CINCO RECORDATORIOS PUSH AL DIA
--
-- Pedido de la duena: pasar de tres a cinco avisos diarios y dejar un solo aviso de racha
-- (el que manda el servidor; el del propio juego se quito). Horas de Colombia (UTC-5); el dia
-- del juego cambia a las 19:00 de Colombia (00:00 UTC):
--   rs-push-manana    09:15 (14:15 UTC)  franja "manana"    (ya existe)
--   rs-push-media     11:30 (16:30 UTC)  franja "media"     (nueva)
--   rs-push-almuerzo  13:20 (18:20 UTC)  franja "almuerzo"  (nueva)
--   rs-push-tarde     15:40 (20:40 UTC)  franja "tarde"     (ya existe)
--   rs-racha-diaria   17:30 (22:30 UTC)  franja "racha"     (ya existe)
-- Las reglas para no hostigar siguen en supabase/functions/enviar-push/reglas.js:
-- nadie recibe avisos si ya estudio hoy; los avisos extra solo llegan a quien estudio hace
-- 1 o 2 dias; "Solo racha" deja unicamente la racha.
--
-- PASOS PREVIOS (persona duena):
--   1. Desplegar la Edge Function enviar-push de este PR (incluye reglas.js con las 5 franjas).
--      Si se ejecuta esta migracion antes de desplegar, la funcion responde "Franja no valida"
--      a las franjas nuevas y no envia nada (no rompe las tres anteriores).
--   2. Backup (Database > Backups).
--   3. Ejecutar este archivo en el SQL Editor.
-- Requisitos que ya estan en produccion: pg_cron, pg_net y el secreto rs_service_role.
-- Idempotente: se puede ejecutar varias veces.
-- =====================================================================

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
    return; -- sin secreto configurado no hace nada (no falla el cron)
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

-- Reprograma sin duplicar (tambien retira jobs de pruebas anteriores)
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job
               where jobname in ('rs-racha-diaria', 'rs-push-alba', 'rs-push-manana', 'rs-push-media',
                                 'rs-push-almuerzo', 'rs-push-tarde', 'rs-push-recreo', 'rs-push-cierre') loop
    perform cron.unschedule(v_id);
  end loop;
end $$;

select cron.schedule('rs-push-manana', '15 14 * * *', $$ select public.rs_push_franja('manana'); $$);
select cron.schedule('rs-push-media', '30 16 * * *', $$ select public.rs_push_franja('media'); $$);
select cron.schedule('rs-push-almuerzo', '20 18 * * *', $$ select public.rs_push_franja('almuerzo'); $$);
select cron.schedule('rs-push-tarde', '40 20 * * *', $$ select public.rs_push_franja('tarde'); $$);
select cron.schedule('rs-racha-diaria', '30 22 * * *', $$ select public.rs_push_franja('racha'); $$);

-- VERIFICACION: falla si algo no quedo bien
do $$
begin
  if (select count(*) from cron.job
       where (jobname, schedule) in (('rs-push-manana', '15 14 * * *'),
                                     ('rs-push-media', '30 16 * * *'),
                                     ('rs-push-almuerzo', '20 18 * * *'),
                                     ('rs-push-tarde', '40 20 * * *'),
                                     ('rs-racha-diaria', '30 22 * * *'))
         and active) <> 5 then
    raise exception 'VERIFICACION: faltan los cinco jobs de recordatorios activos';
  end if;
  if (select count(*) from cron.job where jobname like 'rs-push-%' or jobname = 'rs-racha-diaria') <> 5 then
    raise exception 'VERIFICACION: sobran jobs de recordatorios';
  end if;
  if has_function_privilege('anon', 'public.rs_push_franja(text)', 'execute')
     or has_function_privilege('authenticated', 'public.rs_push_franja(text)', 'execute') then
    raise exception 'VERIFICACION: rs_push_franja no debe ser ejecutable por anon ni authenticated';
  end if;
end
$$;
