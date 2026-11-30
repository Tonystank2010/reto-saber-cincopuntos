-- =====================================================================
-- M3.3 (plan de agentes) - SECCION 17 DEL SCHEMA: PLANES Y TOPE DURO (v83)
-- Aplica la parte pendiente en produccion de supabase/schema.sql
-- (seccion 17): funcion rs_mi_plan() y el tope duro del plan
-- desarrollador (rs_tope_desarrollador + trigger).
--
-- Diferencia consciente con schema.sql (exigida por el plan, regla 3):
-- el correo autorizado NO queda escrito en este SQL. Se lee del Vault.
--
-- PASO MANUAL PREVIO (una sola vez, persona duena):
--   1. Backup: Database > Backups (H3 del plan).
--   2. Guardar el correo autorizado en el Vault:
--        select vault.create_secret('EL-CORREO-AUTORIZADO','rs_correo_autorizado');
--   3. Confirmar que la cuenta actual tiene plan='desarrollador' (la
--      columna ya existe en produccion; este archivo no la toca).
--
-- Fallo seguro: si el secreto no existe, NADIE puede obtener el plan
-- desarrollador (el trigger rechaza todo intento). rs_es_admin(), ya
-- aplicada en produccion, no se toca aqui (su endurecimiento es M4).
-- =====================================================================

create or replace function public.rs_mi_plan()
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce((select plan from public.perfiles where id = auth.uid()), 'basico');
$$;

-- tope duro: el plan desarrollador solo existe para el correo guardado en el Vault (una sola cuenta)
create or replace function public.rs_tope_desarrollador()
returns trigger
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  n int;
  v_correo text;
begin
  if new.plan = 'desarrollador' and (tg_op = 'INSERT' or old.plan is distinct from 'desarrollador') then
    select lower(decrypted_secret) into v_correo
      from vault.decrypted_secrets
     where name = 'rs_correo_autorizado'
     limit 1;
    if v_correo is null or v_correo = '' then
      raise exception 'Falta el secreto rs_correo_autorizado en el Vault: no se puede conceder el plan desarrollador.';
    end if;
    if not exists (
      select 1 from auth.users u
      where u.id = new.id and lower(u.email) = v_correo
    ) then
      raise exception 'El plan desarrollador solo puede tenerlo la cuenta autorizada (se otorga solo desde la base de datos).';
    end if;
    select count(*) into n from public.perfiles p
      join auth.users u on u.id = p.id
      where p.plan = 'desarrollador' and p.id is distinct from new.id
        and lower(u.email) = v_correo;
    if n >= 1 then
      raise exception 'Ya existe una cuenta con el plan desarrollador.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists rs_tope_desarrollador_trg on public.perfiles;
create trigger rs_tope_desarrollador_trg
  before insert or update on public.perfiles
  for each row execute function public.rs_tope_desarrollador();

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--   select public.rs_mi_plan();
--     -> 'basico' (o el plan de la cuenta que consulta)
--   select count(*) from public.perfiles where plan='desarrollador';
--     -> 1 (solo la cuenta autorizada)
--   Prueba del tope (debe FALLAR con la excepcion del trigger):
--     begin;
--       update public.perfiles set plan='desarrollador' where id=(select id from public.perfiles where plan<>'desarrollador' limit 1);
--     rollback;
--   select name from vault.decrypted_secrets where name='rs_correo_autorizado';
--     -> debe existir (paso manual 2); si falta, el tope queda cerrado para todos.
-- =====================================================================
