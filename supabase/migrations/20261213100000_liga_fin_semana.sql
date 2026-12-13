-- =====================================================================
-- 13 de diciembre de 2026 - M12 DEL TABLERO: AVISO DE LIGA EL FIN DE SEMANA
--
-- Conecta avisosLiga (supabase/functions/enviar-push/reglas.js) a un cron de
-- fin de semana: sabado y domingo a las 15:00 de Colombia (20:00 UTC), dentro
-- de la temporada que cierra el domingo 7:00 p. m. hora de Colombia.
--
-- Que hace: dos jobs de pg_cron llaman a public.rs_push_franja('liga'); la
-- funcion (misma de 20261211150000 con la franja "liga" aceptada y la
-- search_path vacia segun la correccion 20261212100000) llama a la Edge
-- Function enviar-push, que:
--   - lee la liga desde progreso (la misma base que rs_liga: usuarios no
--     baneados, semana en curso; el juego define wk = floor((day()+3)/7)),
--   - agrupa por liga y aplica avisosLiga (zona de descenso, ultimo puesto
--     seguro, ascenso en riesgo; un solo aviso por persona),
--   - solo avisa a quien tenga suscripcion push activa y preferencia "Normal"
--     ("nunca" y "pocas" quedan fuera),
--   - no cuenta en los cinco avisos del dia.
--
-- PASOS PREVIOS (persona duena):
--   1. Aplicar 20261211150000_push_cinco_avisos.sql y la correccion
--      20261212100000_push_franja_search_path.sql (este archivo reemplaza la
--      funcion y ya trae la search_path vacia).
--   2. Desplegar la Edge Function enviar-push de este PR (sin desplegarla, el
--      cron respondera "Franja no valida" y no enviara nada; no rompe los
--      cinco avisos diarios).
--   3. Backup (Database > Backups).
--   4. Ejecutar este archivo en el SQL Editor.
-- Requisitos que ya estan en produccion: pg_cron, pg_net y el secreto
-- rs_service_role.
-- Idempotente: se puede ejecutar varias veces.
-- Prohibido ejecutar SQL remoto desde los agentes: lo aplica la duena.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES (fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_proc
                  where proname = 'rs_push_franja'
                    and pronamespace = 'public'::regnamespace) then
    raise exception 'PRECONDICION: no existe public.rs_push_franja(text); aplicar antes 20261211150000_push_cinco_avisos.sql.';
  end if;
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'PRECONDICION: pg_cron no esta disponible.';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1) FUNCION: misma de la 115000 (con la search_path de la correccion
--    12100000) mas la franja "liga" aceptada. Nada mas cambia.
-- ---------------------------------------------------------------------
create or replace function public.rs_push_franja(p_franja text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  if p_franja not in ('manana', 'media', 'almuerzo', 'tarde', 'racha', 'liga') then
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

-- ---------------------------------------------------------------------
-- 2) CRON DE FIN DE SEMANA: sabado y domingo 20:00 UTC (15:00 Colombia).
--    Desagenda primero (sin duplicar, tambien retira jobs de pruebas).
--    NO toca los cinco jobs diarios.
-- ---------------------------------------------------------------------
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job
               where jobname in ('rs-liga-sabado', 'rs-liga-domingo', 'rs-liga-fin', 'rs-liga') loop
    perform cron.unschedule(v_id);
  end loop;
end $$;

select cron.schedule('rs-liga-sabado', '0 20 * * 6', $$ select public.rs_push_franja('liga'); $$);
select cron.schedule('rs-liga-domingo', '0 20 * * 7', $$ select public.rs_push_franja('liga'); $$);

-- VERIFICACION: falla si algo no quedo bien
do $$
begin
  if (select count(*) from cron.job
       where (jobname, schedule) in (('rs-liga-sabado', '0 20 * * 6'),
                                     ('rs-liga-domingo', '0 20 * * 7'))
         and active) <> 2 then
    raise exception 'VERIFICACION: faltan los dos jobs de liga del fin de semana';
  end if;
  if (select count(*) from cron.job where jobname like 'rs-liga%') <> 2 then
    raise exception 'VERIFICACION: sobran jobs de liga';
  end if;
  -- los cinco avisos diarios quedan intactos
  if (select count(*) from cron.job
       where (jobname, schedule) in (('rs-push-manana', '15 14 * * *'),
                                     ('rs-push-media', '30 16 * * *'),
                                     ('rs-push-almuerzo', '20 18 * * *'),
                                     ('rs-push-tarde', '40 20 * * *'),
                                     ('rs-racha-diaria', '30 22 * * *'))
         and active) <> 5 then
    raise exception 'VERIFICACION: los cinco jobs diarios deben seguir activos y sin cambios';
  end if;
  if (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
       where proname = 'rs_push_franja'
         and pronamespace = 'public'::regnamespace) <> '' then
    raise exception 'VERIFICACION: la search_path de rs_push_franja debe quedar vacia';
  end if;
  if (select prosecdef from pg_proc
       where proname = 'rs_push_franja'
         and pronamespace = 'public'::regnamespace) is not true then
    raise exception 'VERIFICACION: rs_push_franja debe seguir siendo SECURITY DEFINER';
  end if;
  if has_function_privilege('anon', 'public.rs_push_franja(text)', 'execute')
     or has_function_privilege('authenticated', 'public.rs_push_franja(text)', 'execute') then
    raise exception 'VERIFICACION: rs_push_franja no debe ser ejecutable por anon ni authenticated';
  end if;
end
$$;
