-- =====================================================================
-- 12 de diciembre de 2026 - M13: CORRECCION DE SEARCH_PATH EN rs_push_franja
--
-- La revision M13 (docs/calidad/REVISION-M13.md) encontro que la funcion
-- public.rs_push_franja(text) creada por 20261211150000_push_cinco_avisos.sql
-- usa `set search_path = public, vault, extensions` (heredado de la migracion
-- 20261203100000_push_franjas.sql) en vez de la convencion del proyecto
-- (`set search_path = ''` con todas las referencias calificadas, como en M10,
-- M11 y las senales del piloto).
--
-- El riesgo real es bajo: el cuerpo califica vault.decrypted_secrets,
-- net.http_post y cron.*; pg_catalog se busca siempre primero. Pero unificar
-- la convencion elimina la superficie si alguien edita el cuerpo despues sin
-- calificar los nombres, y deja el linter y las revisiones con una sola regla.
--
-- COMO APLICARLA (persona duena):
--   1. Backup (Database > Backups).
--   2. Aplicar 20261211150000_push_cinco_avisos.sql (y tener desplegada la
--      Edge Function enviar-push con las 5 franjas; ver su encabezado).
--   3. Ejecutar ESTE archivo en el SQL Editor.
-- Idempotente: se puede ejecutar varias veces. No toca el cuerpo de la
-- funcion ni los jobs del cron: solo el atributo search_path.
-- Prohibido ejecutar SQL remoto desde los agentes: lo aplica la duena.
-- =====================================================================

alter function public.rs_push_franja(text) set search_path = '';

-- VERIFICACION: falla si algo no quedo bien
do $$
declare
  v_config text;
begin
  if not exists (select 1 from pg_proc
                  where proname = 'rs_push_franja'
                    and pronamespace = 'public'::regnamespace) then
    raise exception 'VERIFICACION: no existe public.rs_push_franja(text); aplicar antes 20261211150000_push_cinco_avisos.sql';
  end if;
  select coalesce((select (select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%') from pg_proc
                    where proname = 'rs_push_franja'
                      and pronamespace = 'public'::regnamespace), '') into v_config;
  if v_config <> '' then
    raise exception 'VERIFICACION: la search_path de rs_push_franja quedo en "%", se esperaba vacia', v_config;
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
