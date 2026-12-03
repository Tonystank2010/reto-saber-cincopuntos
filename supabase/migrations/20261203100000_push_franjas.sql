-- =====================================================================
-- v98 (3 de diciembre de 2026) - RECORDATORIOS PUSH DURANTE EL DIA
--
-- Tres avisos posibles al dia, cada uno con reglas para no hostigar (ver
-- supabase/functions/enviar-push/reglas.js):
--   rs-push-manana   09:15 Colombia (14:15 UTC)  franja "manana"
--   rs-push-tarde    15:40 Colombia (20:40 UTC)  franja "tarde"
--   rs-racha-diaria  17:30 Colombia (22:30 UTC)  franja "racha"
-- El dia del juego cambia a las 19:00 de Colombia (00:00 UTC), asi que el
-- aviso de racha pasa de las 19:00 (cuando la racha ya se habia perdido) a
-- las 17:30, con hora y media de margen.
--
-- Tambien sube el tiempo de espera de pg_net de 5 s a 30 s: con 5 s la
-- respuesta de la Edge Function no alcanzaba a registrarse.
--
-- PASOS PREVIOS (persona duena):
--   1. Desplegar la Edge Function enviar-push de este PR (incluye reglas.js).
--   2. Backup (Database > Backups).
--   3. Ejecutar este archivo en el SQL Editor.
-- Requisitos que ya estan en produccion: pg_cron, pg_net y el secreto
-- rs_service_role en el Vault (migracion 131).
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
  if p_franja not in ('manana', 'tarde', 'racha') then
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

-- La funcion antigua queda como alias de la franja racha (compatibilidad).
create or replace function public.rs_push_racha()
returns void
language sql
security definer
set search_path = public
as $$ select public.rs_push_franja('racha'); $$;

-- Solo el cron (rol postgres) puede dispararlas; nunca por REST.
revoke execute on function public.rs_push_franja(text) from public, anon, authenticated;
revoke execute on function public.rs_push_racha() from public, anon, authenticated;

-- Reprograma sin duplicar
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job
               where jobname in ('rs-racha-diaria', 'rs-push-manana', 'rs-push-tarde') loop
    perform cron.unschedule(v_id);
  end loop;
end $$;

select cron.schedule('rs-push-manana', '15 14 * * *', $$ select public.rs_push_franja('manana'); $$);
select cron.schedule('rs-push-tarde', '40 20 * * *', $$ select public.rs_push_franja('tarde'); $$);
select cron.schedule('rs-racha-diaria', '30 22 * * *', $$ select public.rs_push_franja('racha'); $$);

-- VERIFICACION: falla si algo no quedo bien
do $$
begin
  if (select count(*) from cron.job
       where (jobname, schedule) in (('rs-push-manana', '15 14 * * *'),
                                     ('rs-push-tarde', '40 20 * * *'),
                                     ('rs-racha-diaria', '30 22 * * *'))
         and active) <> 3 then
    raise exception 'VERIFICACION: faltan los tres jobs de recordatorios activos';
  end if;
  if has_function_privilege('anon', 'public.rs_push_franja(text)', 'execute')
     or has_function_privilege('authenticated', 'public.rs_push_franja(text)', 'execute') then
    raise exception 'VERIFICACION: rs_push_franja no debe ser ejecutable por anon ni authenticated';
  end if;
  if has_function_privilege('anon', 'public.rs_push_racha()', 'execute')
     or has_function_privilege('authenticated', 'public.rs_push_racha()', 'execute') then
    raise exception 'VERIFICACION: rs_push_racha no debe ser ejecutable por anon ni authenticated';
  end if;
end
$$;
