-- =====================================================================
-- RESPALDO DE ESTRUCTURA (no de datos) del esquema public en produccion
-- Tomado el 2026-12-01, ANTES de aplicar las migraciones del plan
-- (20261130131000 a 20261130141000). Solo lectura: generado con
-- pg_get_functiondef, pg_policies, pg_get_triggerdef y pg_indexes.
-- No contiene datos, correos ni secretos.
--
-- Uso: si una migracion deja algo roto, pegar este archivo completo en el
-- SQL Editor para volver a las funciones, politicas, triggers e indices
-- que habia. Los objetos NUEVOS que crean las migraciones (esquema
-- privado, vista liga_publica, jobs de pg_cron) hay que quitarlos aparte.
-- Los datos se respaldan con la exportacion CSV de cada tabla.
-- =====================================================================

begin;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.perfiles (id, email, nombre, rol, grado)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    case
      when new.raw_user_meta_data->>'rol' in ('estudiante','profesor','admin')
        then new.raw_user_meta_data->>'rol'
      else 'estudiante'
    end,
    nullif(new.raw_user_meta_data->>'grado', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.rs_baneado(p_uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select baneado from public.perfiles where id = p_uid), false);
$function$
;

CREATE OR REPLACE FUNCTION public.rs_cupo_usuarios()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  total int;
  limite constant int := 50;  -- cambia aqui el numero de cupos si quieres
begin
  select count(*) into total from auth.users;
  if total >= limite then
    raise exception 'CUPO LLENO: se alcanzo el maximo de % usuarios registrados. No se pueden crear mas cuentas por ahora.', limite
      using errcode = 'P0001';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.rs_es_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select not public.rs_baneado(auth.uid()) and public.rs_mi_rol() = 'admin';
$function$
;

CREATE OR REPLACE FUNCTION public.rs_guardia_perfiles()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  jwt_role text := nullif(auth.role(), '');
  mi_rol   text := public.rs_mi_rol();
  mi_plan  text := (select plan from public.perfiles where id = auth.uid());
  cambio   text := '';
begin
  if jwt_role = 'service_role'
     or (jwt_role is null and session_user in ('postgres', 'supabase_admin')) then
    return new;
  end if;

  if auth.uid() is null then
    raise exception 'Solo usuarios autenticados pueden modificar perfiles.';
  end if;

  if new.rol is distinct from old.rol then cambio := 'rol'; end if;
  if new.plan is distinct from old.plan then cambio := coalesce(nullif(cambio,'')||', ','')||'plan'; end if;
  if new.grado is distinct from old.grado
     and not (old.grado is null and new.grado is not null and new.grado <> '' and mi_rol = 'estudiante') then
    cambio := coalesce(nullif(cambio,'')||', ','')||'grado';
  end if;
  if new.baneado is distinct from old.baneado then cambio := coalesce(nullif(cambio,'')||', ','')||'baneado'; end if;

  if cambio = '' then
    return new;
  end if;

  if mi_plan = 'desarrollador' then
    return new;
  end if;

  if mi_rol = 'profesor' and cambio = 'baneado' then
    if old.rol = 'estudiante' and old.grado = public.rs_mi_grado() then
      return new;
    end if;
    raise exception 'Como profesor solo puedes banear estudiantes de tu grado (%).', public.rs_mi_grado();
  end if;

  raise exception 'No tienes permiso para modificar % en perfiles.', cambio;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.rs_guardia_puntos()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.puntos is null then
    return new;
  end if;
  if public.rs_mi_rol() <> 'admin' then
    if tg_op = 'INSERT' and new.puntos > 500 then
      new.puntos := 500;
    elsif tg_op = 'UPDATE' and old.puntos is not null and new.puntos > old.puntos
          and new.puntos - old.puntos > 500 then
      new.puntos := old.puntos + 500;
    end if;
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.rs_mi_grado()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select (select grado from public.perfiles where id = auth.uid());
$function$
;

CREATE OR REPLACE FUNCTION public.rs_mi_rol()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select rol from public.perfiles where id = auth.uid()), 'estudiante');
$function$
;

CREATE OR REPLACE FUNCTION public.rs_profesor_de(p_grado text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select not public.rs_baneado(auth.uid())
         and public.rs_mi_rol() = 'profesor'
         and public.rs_mi_grado() = p_grado;
$function$
;

CREATE OR REPLACE FUNCTION public.rs_registrar_puntos(p_op uuid, p_delta integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  nueva uuid;
  total integer;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;
  if p_op is null then
    raise exception 'Operacion invalida';
  end if;
  if p_delta is null or p_delta < 1 or p_delta > 500 then
    raise exception 'Delta invalido';
  end if;

  insert into public.rs_ops_puntos (op, usuario)
  values (p_op, auth.uid())
  on conflict (op) do nothing
  returning op into nueva;

  if nueva is null then
    select puntos into total
      from public.perfiles
      where id = auth.uid() and baneado = false;
    if total is null then
      raise exception 'Sin perfil valido';
    end if;
    return total;
  end if;

  update public.perfiles
    set puntos = least(coalesce(puntos, 0) + p_delta, 1000000)
    where id = auth.uid() and baneado = false
    returning puntos into total;

  if total is null then
    raise exception 'Sin perfil valido';
  end if;
  return total;
end;
$function$
;

drop policy if exists auditoria_insert on public.auditoria;
create policy auditoria_insert on public.auditoria as PERMISSIVE for INSERT to authenticated with check (((actor = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists auditoria_select_admin on public.auditoria;
create policy auditoria_select_admin on public.auditoria as PERMISSIVE for SELECT to authenticated using (rs_es_admin());

drop policy if exists duelos_participantes on public.duelos;
create policy duelos_participantes on public.duelos as PERMISSIVE for ALL to authenticated using (((auth.uid() = anfitrion) OR (auth.uid() = rival))) with check (((auth.uid() = anfitrion) OR (auth.uid() = rival)));

drop policy if exists perfiles_delete_admin on public.perfiles;
create policy perfiles_delete_admin on public.perfiles as PERMISSIVE for DELETE to authenticated using (rs_es_admin());

drop policy if exists perfiles_delete_propio on public.perfiles;
create policy perfiles_delete_propio on public.perfiles as PERMISSIVE for DELETE to authenticated using (((id = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists perfiles_insert_admin on public.perfiles;
create policy perfiles_insert_admin on public.perfiles as PERMISSIVE for INSERT to authenticated with check (rs_es_admin());

drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles as PERMISSIVE for SELECT to authenticated using (((NOT rs_baneado(auth.uid())) AND ((id = auth.uid()) OR rs_es_admin() OR ((rs_mi_rol() = 'profesor'::text) AND (rol = 'estudiante'::text) AND (grado = rs_mi_grado())))));

drop policy if exists perfiles_update_admin on public.perfiles;
create policy perfiles_update_admin on public.perfiles as PERMISSIVE for UPDATE to authenticated using (rs_es_admin()) with check (rs_es_admin());

drop policy if exists perfiles_update_profesor on public.perfiles;
create policy perfiles_update_profesor on public.perfiles as PERMISSIVE for UPDATE to authenticated using (((NOT rs_baneado(auth.uid())) AND (rs_mi_rol() = 'profesor'::text) AND (rol = 'estudiante'::text) AND (grado = rs_mi_grado()))) with check (((rs_mi_rol() = 'profesor'::text) AND (rol = 'estudiante'::text) AND (grado = rs_mi_grado())));

drop policy if exists perfiles_update_propio on public.perfiles;
create policy perfiles_update_propio on public.perfiles as PERMISSIVE for UPDATE to authenticated using (((id = auth.uid()) AND (NOT rs_baneado(auth.uid())))) with check (((id = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists progreso_admin_all on public.progreso;
create policy progreso_admin_all on public.progreso as PERMISSIVE for ALL to authenticated using (rs_es_admin()) with check (rs_es_admin());

drop policy if exists progreso_delete_propio on public.progreso;
create policy progreso_delete_propio on public.progreso as PERMISSIVE for DELETE to authenticated using (((user_id = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists progreso_insert on public.progreso;
create policy progreso_insert on public.progreso as PERMISSIVE for INSERT to authenticated with check (((user_id = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists progreso_profesor_select on public.progreso;
create policy progreso_profesor_select on public.progreso as PERMISSIVE for SELECT to authenticated using (((NOT rs_baneado(auth.uid())) AND (rs_mi_rol() = 'profesor'::text) AND (EXISTS ( SELECT 1
   FROM perfiles p
  WHERE ((p.id = progreso.user_id) AND (p.rol = 'estudiante'::text) AND (p.grado = rs_mi_grado()))))));

drop policy if exists progreso_select on public.progreso;
create policy progreso_select on public.progreso as PERMISSIVE for SELECT to authenticated using (((user_id = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists progreso_update on public.progreso;
create policy progreso_update on public.progreso as PERMISSIVE for UPDATE to authenticated using (((user_id = auth.uid()) AND (NOT rs_baneado(auth.uid())))) with check (((user_id = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists push_delete_propio on public.push_suscripciones;
create policy push_delete_propio on public.push_suscripciones as PERMISSIVE for DELETE to authenticated using ((usuario = auth.uid()));

drop policy if exists push_insert_propio on public.push_suscripciones;
create policy push_insert_propio on public.push_suscripciones as PERMISSIVE for INSERT to authenticated with check (((usuario = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists push_select_propio on public.push_suscripciones;
create policy push_select_propio on public.push_suscripciones as PERMISSIVE for SELECT to authenticated using (((usuario = auth.uid()) AND (NOT rs_baneado(auth.uid()))));

drop policy if exists rs_ops_puntos_propias on public.rs_ops_puntos;
create policy rs_ops_puntos_propias on public.rs_ops_puntos as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = usuario));

drop policy if exists tareas_delete_propio on public.tareas;
create policy tareas_delete_propio on public.tareas as PERMISSIVE for DELETE to authenticated using (((NOT rs_baneado(auth.uid())) AND ((profesor = auth.uid()) OR rs_es_admin())));

drop policy if exists tareas_insert_profesor on public.tareas;
create policy tareas_insert_profesor on public.tareas as PERMISSIVE for INSERT to authenticated with check (((NOT rs_baneado(auth.uid())) AND (rs_es_admin() OR ((rs_mi_rol() = 'profesor'::text) AND (grado = rs_mi_grado())))));

drop policy if exists tareas_select on public.tareas;
create policy tareas_select on public.tareas as PERMISSIVE for SELECT to authenticated using (((NOT rs_baneado(auth.uid())) AND (rs_es_admin() OR ((rs_mi_rol() = 'profesor'::text) AND (grado = rs_mi_grado())) OR ((rs_mi_rol() = 'estudiante'::text) AND (grado = rs_mi_grado())))));

drop trigger if exists rs_guardia_perfiles_trg on public.perfiles;
CREATE TRIGGER rs_guardia_perfiles_trg BEFORE UPDATE ON public.perfiles FOR EACH ROW EXECUTE FUNCTION rs_guardia_perfiles();

drop trigger if exists rs_guardia_puntos_ins on public.perfiles;
CREATE TRIGGER rs_guardia_puntos_ins BEFORE INSERT ON public.perfiles FOR EACH ROW EXECUTE FUNCTION rs_guardia_puntos();

drop trigger if exists rs_guardia_puntos_upd on public.perfiles;
CREATE TRIGGER rs_guardia_puntos_upd BEFORE UPDATE ON public.perfiles FOR EACH ROW EXECUTE FUNCTION rs_guardia_puntos();

CREATE INDEX IF NOT EXISTS rs_ops_puntos_usuario_idx ON public.rs_ops_puntos USING btree (usuario);

commit;
