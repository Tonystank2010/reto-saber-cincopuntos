-- =====================================================================
-- HOTFIX DE PRODUCCION (2026-11-30) - pegar COMPLETO en el SQL Editor.
-- Escrito para la base tal como esta HOY en produccion (helpers en public,
-- sin esquema privado). No reemplaza las migraciones del repo; ver notas al final.
--
-- Arregla dos cosas:
--   A) FALLA DE SEGURIDAD: rs_guardia_perfiles no protegia nada. Es SECURITY
--      DEFINER con dueno postgres, asi que dentro de la funcion current_user
--      siempre vale 'postgres' y la primera condicion dejaba pasar todo:
--      cualquier usuario con sesion podia ponerse plan, rol o grado.
--      Ahora se distingue por el rol del JWT de la peticion (auth.role()).
--   B) PUNTOS: el juego publicado (PR 87) ya llama a rs_registrar_puntos, que
--      no existia. Se crea con la migracion M6 y tres ajustes de revision:
--      politica con (select auth.uid()) solo para authenticated, indice de la
--      FK usuario y sin permisos de anon sobre la tabla.
--
-- ANTES: en plan Free no hay backups en el panel; este script no modifica datos
-- (solo reemplaza una funcion y crea tabla y funcion nuevas). Para deshacerlo:
-- 20261130_guardia_y_puntos_REVERSA.sql
-- Todo va en una transaccion: si algo falla, no se aplica nada.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- A) Guardia de columnas de perfiles (misma logica que hoy, con el
--    contexto corregido y el plan desarrollador en lugar del rol 'admin',
--    que la restriccion de rol ya no permite)
-- ---------------------------------------------------------------------
create or replace function public.rs_guardia_perfiles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := nullif(auth.role(), '');
  mi_rol   text := public.rs_mi_rol();
  mi_plan  text := (select plan from public.perfiles where id = auth.uid());
  cambio   text := '';
begin
  -- servidor de confianza: peticion con service_role, o sesion directa sin JWT
  -- (SQL Editor, cron, panel). Las peticiones de la app llegan como
  -- 'authenticator' con JWT 'authenticated' o 'anon' y no entran aqui.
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
$$;

revoke execute on function public.rs_guardia_perfiles() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- B) Puntos del lado del servidor (M6)
-- ---------------------------------------------------------------------
create table if not exists public.rs_ops_puntos (
  op uuid primary key,
  usuario uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now()
);
create index if not exists rs_ops_puntos_usuario_idx on public.rs_ops_puntos (usuario);

alter table public.rs_ops_puntos enable row level security;
revoke all on public.rs_ops_puntos from anon;
revoke insert, update, delete, truncate on public.rs_ops_puntos from authenticated;

drop policy if exists rs_ops_puntos_propias on public.rs_ops_puntos;
create policy rs_ops_puntos_propias on public.rs_ops_puntos
  for select to authenticated using ((select auth.uid()) = usuario);

create or replace function public.rs_registrar_puntos(p_op uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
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
$$;

revoke all on function public.rs_registrar_puntos(uuid, integer) from public, anon;
grant execute on function public.rs_registrar_puntos(uuid, integer) to authenticated;

commit;

-- =====================================================================
-- VERIFICACION (correr despues, en el SQL Editor):
--   select has_function_privilege('anon','public.rs_registrar_puntos(uuid,integer)','execute');  -> false
--   select has_function_privilege('authenticated','public.rs_registrar_puntos(uuid,integer)','execute');  -> true
--   select relrowsecurity from pg_class where oid = 'public.rs_ops_puntos'::regclass;  -> true
--   select prosrc like '%auth.role()%' from pg_proc where oid = 'public.rs_guardia_perfiles'::regproc;  -> true
--   Prueba del guardia simulando una peticion de la app (no cambia nada: rollback):
--     begin;
--       select set_config('request.jwt.claims',
--         json_build_object('sub',(select id from public.perfiles where plan='basico' limit 1),'role','authenticated')::text, true);
--       set local role authenticated;
--       update public.perfiles set plan='desarrollador' where id = auth.uid();
--         -> ERROR: No tienes permiso para modificar plan en perfiles.
--     rollback;
--   En la app: completa una leccion con sesion iniciada y revisa que perfiles.puntos suba.
--
-- NOTAS PARA EL REPO (Mistral):
--   - La migracion M4 (20261130134000_endurecer_helpers.sql) vuelve a escribir
--     rs_guardia_perfiles con el chequeo viejo de current_user: aplicarla
--     reabriria esta falla. Debe quedar despues de este hotfix con la logica
--     de auth.role() (la rama tonystank2010-complete-t3-rls-test-gates ya la trae
--     en 20261130141000_fix_guardia_plan_contexto.sql).
--   - El cliente de M6 (RSXP.vaciar en Reto-Saber.html) tiene una carrera que
--     puede descartar operaciones no confirmadas; corregir en un PR aparte.
-- =====================================================================
