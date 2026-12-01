-- =====================================================================
-- M4 (plan de agentes) - ENDURECER FUNCIONES HELPER
-- Mueve rs_baneado, rs_mi_rol, rs_mi_grado, rs_es_admin y rs_profesor_de
-- del esquema public (expuesto por PostgREST) a un esquema privado NO
-- expuesto: ya no se pueden llamar por REST ni por RPC anon, y el linter
-- deja de reportar authenticated_security_definer_function_executable.
--
-- Verificado en el repo (plan, tarea M4): el juego NO llama ninguna
-- helper por RPC (cero llamadas rpc() en public/juego/Reto-Saber.html;
-- solo lee tablas directamente), asi que no se necesitan wrappers en
-- public. Las policies se recrean apuntando a las versiones privadas.
--
-- Diferencia consciente (continuidad de M3.3 y regla 3 del plan):
-- privado.rs_es_admin() lee el correo autorizado del Vault
-- (rs_correo_autorizado), no de un literal en el SQL. PASO MANUAL PREVIO:
--   select vault.create_secret('EL-CORREO-AUTORIZADO','rs_correo_autorizado');
-- Fallo seguro: sin ese secreto, rs_es_admin() devuelve false para todos
-- (nadie administra desde la app hasta crear el secreto).
--
-- PASO MANUAL PREVIO: backup (Database > Backups, H3 del plan).
-- Aplicar DESPUES de 20261130133000_seccion17_tope_desarrollador.sql.
-- Idempotente: se puede re-ejecutar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) ESQUEMA PRIVADO (no esta en los schemas expuestos de PostgREST)
-- ---------------------------------------------------------------------
create schema if not exists privado;

-- ---------------------------------------------------------------------
-- 2) LAS 5 HELPERS EN PRIVADO (mismos cuerpos, mismos nombres)
-- ---------------------------------------------------------------------
create or replace function privado.rs_baneado(p_uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select baneado from public.perfiles where id = p_uid), false);
$$;

create or replace function privado.rs_mi_rol()
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce((select rol from public.perfiles where id = auth.uid()), 'estudiante');
$$;

create or replace function privado.rs_mi_grado()
returns text
language sql stable security definer set search_path = public
as $$
  select (select grado from public.perfiles where id = auth.uid());
$$;

-- el usuario actual tiene acceso total: plan desarrollador con el correo
-- autorizado (leido del Vault, paso manual arriba), sin baneo
create or replace function privado.rs_es_admin()
returns boolean
language plpgsql stable security definer set search_path = public, vault, privado
as $$
declare
  v_correo text;
begin
  select lower(decrypted_secret) into v_correo
    from vault.decrypted_secrets
   where name = 'rs_correo_autorizado'
   limit 1;
  if v_correo is null or v_correo = '' then
    return false;
  end if;
  return not privado.rs_baneado(auth.uid())
    and (select plan from public.perfiles where id = auth.uid()) = 'desarrollador'
    and exists (
      select 1 from auth.users u
      where u.id = auth.uid() and lower(u.email) = v_correo
    );
end;
$$;

-- el usuario actual es profesor activo del grado indicado
create or replace function privado.rs_profesor_de(p_grado text)
returns boolean
language sql stable security definer set search_path = public, privado
as $$
  select not privado.rs_baneado(auth.uid())
         and privado.rs_mi_rol() = 'profesor'
         and privado.rs_mi_grado() = p_grado;
$$;

-- ---------------------------------------------------------------------
-- 3) GUARDIA DE PERFILES: misma logica, llamando a las helpers privadas
--    (create or replace conserva el trigger existente)
-- ---------------------------------------------------------------------
create or replace function public.rs_guardia_perfiles()
returns trigger
language plpgsql
security definer
set search_path = public, privado
as $$
declare
  mi_rol   text := privado.rs_mi_rol();
  mi_plan  text := (select plan from public.perfiles where id = auth.uid());
  baneo    boolean := privado.rs_baneado(auth.uid());
  cambio   text := '';
  jwt_role text := nullif(auth.role(), '');
begin
  -- v90.1: distingue el rol JWT del cliente del dueño efectivo de la
  -- funcion SECURITY DEFINER. Dentro de la funcion, current_user SIEMPRE
  -- es 'postgres', de modo que la comparacion anterior con ese nombre
  -- dejaba pasar cualquier cambio de plan/rol/grado/baneo de cualquier
  -- cliente. Logica identica a la version que corre en produccion
  -- (hotfix 2026-11-30).
  if jwt_role = 'service_role'
     or (jwt_role is null and session_user in ('postgres', 'service_role', 'supabase_admin')) then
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
    if old.rol = 'estudiante' and old.grado = privado.rs_mi_grado() then
      return new;
    end if;
    raise exception 'Como profesor solo puedes banear estudiantes de tu grado (%).', privado.rs_mi_grado();
  end if;

  raise exception 'No tienes permiso para modificar % en perfiles.', cambio;
end;
$$;

-- ---------------------------------------------------------------------
-- 4) RECREAR LAS POLICIES QUE REFERENCIAN LAS HELPERS (necesario antes
--    de borrar las funciones publicas: las policies dependen de ellas)
-- ---------------------------------------------------------------------
-- perfiles (secciones 5 y 9 del schema)
drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles
  for select to authenticated
  using (
    not privado.rs_baneado(auth.uid())
    and (
      id = auth.uid()
      or privado.rs_es_admin()
      or (privado.rs_mi_rol() = 'profesor' and rol = 'estudiante' and grado = privado.rs_mi_grado())
    )
  );

drop policy if exists perfiles_update_propio on public.perfiles;
create policy perfiles_update_propio on public.perfiles
  for update to authenticated
  using (id = auth.uid() and not privado.rs_baneado(auth.uid()))
  with check (id = auth.uid() and not privado.rs_baneado(auth.uid()));

drop policy if exists perfiles_update_profesor on public.perfiles;
create policy perfiles_update_profesor on public.perfiles
  for update to authenticated
  using (
    not privado.rs_baneado(auth.uid())
    and privado.rs_mi_rol() = 'profesor'
    and rol = 'estudiante'
    and grado = privado.rs_mi_grado()
  )
  with check (
    privado.rs_mi_rol() = 'profesor'
    and rol = 'estudiante'
    and grado = privado.rs_mi_grado()
  );

drop policy if exists perfiles_update_admin on public.perfiles;
create policy perfiles_update_admin on public.perfiles
  for update to authenticated
  using (privado.rs_es_admin())
  with check (privado.rs_es_admin());

drop policy if exists perfiles_insert_admin on public.perfiles;
create policy perfiles_insert_admin on public.perfiles
  for insert to authenticated with check (privado.rs_es_admin());

drop policy if exists perfiles_delete_admin on public.perfiles;
create policy perfiles_delete_admin on public.perfiles
  for delete to authenticated using (privado.rs_es_admin());

drop policy if exists perfiles_delete_propio on public.perfiles;
create policy perfiles_delete_propio on public.perfiles
  for delete to authenticated
  using (id = auth.uid() and not privado.rs_baneado(auth.uid()));

-- progreso (secciones 6 y 9 del schema)
drop policy if exists progreso_select on public.progreso;
create policy progreso_select on public.progreso
  for select to authenticated
  using (user_id = auth.uid() and not privado.rs_baneado(auth.uid()));

drop policy if exists progreso_insert on public.progreso;
create policy progreso_insert on public.progreso
  for insert to authenticated
  with check (user_id = auth.uid() and not privado.rs_baneado(auth.uid()));

drop policy if exists progreso_update on public.progreso;
create policy progreso_update on public.progreso
  for update to authenticated
  using (user_id = auth.uid() and not privado.rs_baneado(auth.uid()))
  with check (user_id = auth.uid() and not privado.rs_baneado(auth.uid()));

drop policy if exists progreso_profesor_select on public.progreso;
create policy progreso_profesor_select on public.progreso
  for select to authenticated
  using (
    not privado.rs_baneado(auth.uid())
    and privado.rs_mi_rol() = 'profesor'
    and exists (
      select 1 from public.perfiles p
      where p.id = progreso.user_id
        and p.rol = 'estudiante'
        and p.grado = privado.rs_mi_grado()
    )
  );

drop policy if exists progreso_admin_all on public.progreso;
create policy progreso_admin_all on public.progreso
  for all to authenticated
  using (privado.rs_es_admin())
  with check (privado.rs_es_admin());

drop policy if exists progreso_delete_propio on public.progreso;
create policy progreso_delete_propio on public.progreso
  for delete to authenticated
  using (user_id = auth.uid() and not privado.rs_baneado(auth.uid()));

-- tareas (seccion 11 del schema)
drop policy if exists tareas_select on public.tareas;
create policy tareas_select on public.tareas
  for select to authenticated
  using (
    not privado.rs_baneado(auth.uid())
    and (
      privado.rs_es_admin()
      or (privado.rs_mi_rol() = 'profesor' and grado = privado.rs_mi_grado())
      or (privado.rs_mi_rol() = 'estudiante' and grado = privado.rs_mi_grado())
    )
  );

drop policy if exists tareas_insert_profesor on public.tareas;
create policy tareas_insert_profesor on public.tareas
  for insert to authenticated
  with check (
    not privado.rs_baneado(auth.uid())
    and (
      privado.rs_es_admin()
      or (privado.rs_mi_rol() = 'profesor' and grado = privado.rs_mi_grado())
    )
  );

drop policy if exists tareas_delete_propio on public.tareas;
create policy tareas_delete_propio on public.tareas
  for delete to authenticated
  using (
    not privado.rs_baneado(auth.uid())
    and (profesor = auth.uid() or privado.rs_es_admin())
  );

-- auditoria (seccion 12 del schema)
drop policy if exists auditoria_insert on public.auditoria;
create policy auditoria_insert on public.auditoria
  for insert to authenticated
  with check (actor = auth.uid() and not privado.rs_baneado(auth.uid()));

drop policy if exists auditoria_select_admin on public.auditoria;
create policy auditoria_select_admin on public.auditoria
  for select to authenticated
  using (privado.rs_es_admin());

-- push_suscripciones (seccion 13 del schema; push_delete_propio no usa helpers)
drop policy if exists push_select_propio on public.push_suscripciones;
create policy push_select_propio on public.push_suscripciones
  for select to authenticated
  using (usuario = auth.uid() and not privado.rs_baneado(auth.uid()));

drop policy if exists push_insert_propio on public.push_suscripciones;
create policy push_insert_propio on public.push_suscripciones
  for insert to authenticated
  with check (usuario = auth.uid() and not privado.rs_baneado(auth.uid()));

-- ---------------------------------------------------------------------
-- 4b) GUARDIA DE PUNTOS: se recrea ANTES de borrar las helpers publicas.
-- La version vigente en produccion (endurecimiento aplicado a mano) llama a
-- public.rs_mi_rol(); Postgres NO registra dependencias dentro del cuerpo
-- plpgsql, asi que el drop de la seccion 5 no fallaria y dejaria el trigger
-- roto: cada insert/update en perfiles (registro y sincronizacion de puntos)
-- daria 'function public.rs_mi_rol() does not exist'. Se alinea con la
-- version del schema (M1): decide por plan, sin helpers.
-- ---------------------------------------------------------------------
create or replace function public.rs_guardia_puntos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.puntos is null then
    return new;
  end if;
  if (select plan from public.perfiles where id = auth.uid()) is distinct from 'desarrollador' then
    if tg_op = 'INSERT' and new.puntos > 500 then
      new.puntos := 500;
    elsif tg_op = 'UPDATE' and old.puntos is not null and new.puntos > old.puntos
          and new.puntos - old.puntos > 500 then
      new.puntos := old.puntos + 500;
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 5) BORRAR LAS HELPERS PUBLICAS (las policies ya no dependen de ellas)
-- ---------------------------------------------------------------------
drop function if exists public.rs_baneado(uuid);
drop function if exists public.rs_mi_rol();
drop function if exists public.rs_mi_grado();
drop function if exists public.rs_es_admin();
drop function if exists public.rs_profesor_de(text);

-- ---------------------------------------------------------------------
-- 6) PERMISOS DEL ESQUEMA PRIVADO
--    PostgREST solo expone public, pero se dejan los grants explícitos
--    como segunda barrera: anon y public sin acceso; authenticated solo
--    con EXECUTE (las policies corren con los privilegios de quien
--    consulta y necesitan ejecutar las helpers).
-- ---------------------------------------------------------------------
revoke all on schema privado from public;
revoke all on schema privado from anon;
grant usage on schema privado to authenticated;

revoke execute on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated;

alter default privileges in schema privado
  revoke execute on functions from public;
alter default privileges in schema privado
  grant execute on functions to authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--
--   1. Las 5 helpers viven en privado y ya no existen en public:
--        select routine_name from information_schema.routines
--         where routine_schema='privado' order by 1;
--          -> rs_baneado, rs_es_admin, rs_mi_grado, rs_mi_rol, rs_profesor_de
--        select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--         where n.nspname='public' and p.proname in
--          ('rs_baneado','rs_mi_rol','rs_mi_grado','rs_es_admin','rs_profesor_de');
--          -> 0
--
--   2. Las 20 policies recreadas apuntan a privado (cada una define la
--      expresion que antes usaba public.*):
--        select tablename, policyname from pg_policies
--         where schemaname='public' order by 1,2;
--          -> mismas 20 policies con los mismos nombres que antes
--
--   3. REST ya no las expone (con la URL y anon key del proyecto):
--        curl -s "$SUPABASE_URL/rest/v1/rpc/rs_mi_rol" -H "apikey: $ANON"
--          -> 404 (funcion no encontrada)
--
--   4. Linter de Supabase (Database > Lints): la advertencia
--      authenticated_security_definer_function_executable ya no aparece.
--
--   5. Funcional (con sesion real en la app):
--        - estudiante: ve solo su perfil y su progreso (igual que antes)
--        - profesor: ve estudiantes de su grado (igual que antes)
--        - baneado: no ve nada (igual que antes)
--        - desarrollador (con el secreto rs_correo_autorizado creado):
--          ve todo (igual que antes). SIN el secreto, el acceso de
--          desarrollador queda cerrado hasta crearlo: es el fallo seguro.
--        - insert/update en perfiles sigue funcionando (guardia de puntos
--          recreada en 4b, sin dependencia de las helpers borradas).
--   6. Ninguna funcion de public referencia las helpers publicas borradas:
--        select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--         where n.nspname = 'public'
--           and pg_get_functiondef(p.oid) ~ 'public\.rs_(mi_rol|mi_grado|baneado|es_admin|profesor_de)\(';
--        -> 0 filas
--   7. La guardia decide por auth.role(), nunca por current_user (issue #89,
--      punto 1):
--        select prosrc like '%auth.role()%' and prosrc not like '%current_user in%'
--          from pg_proc where oid = 'public.rs_guardia_perfiles'::regproc;
--        -> true
--      Prueba funcional (con sesion real, en transaccion con rollback):
--        begin;
--          select set_config('request.jwt.claims',
--            json_build_object('sub', (select id from public.perfiles
--                               where plan = 'basico' limit 1),
--                              'role', 'authenticated')::text, true);
--          set local role authenticated;
--          update public.perfiles set plan = 'desarrollador' where id = auth.uid();
--            -> ERROR: No tienes permiso para modificar plan en perfiles.
--        rollback;
-- =====================================================================
