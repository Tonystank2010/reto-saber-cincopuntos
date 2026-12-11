-- =====================================================================
-- Baneo con fecha de fin y llave revocada = sin acceso (11-dic-2026, pedido de la duena)
-- supabase/migrations/20261211130000_baneo_temporal.sql
--
-- Antes: perfiles.baneado era un si/no sin fecha, y la RLS impedia que el
-- baneado leyera su propio perfil, asi que el juego no se enteraba del
-- baneo y la persona seguia jugando en su dispositivo (solo perdia la nube
-- y la liga).
--
-- 1. perfiles.baneado_hasta (timestamptz) y perfiles.baneo_motivo (text).
--    Baneo activo = baneado y (baneado_hasta es null o baneado_hasta > now()).
--    baneado_hasta null = indefinido. Al pasar la fecha el baneo se levanta
--    solo, sin tocar nada.
-- 2. privado.rs_baneado(uid) usa esa regla: todas las politicas que ya lo
--    llaman (perfiles, progreso, tareas, push, auditoria, liga) respetan la
--    fecha sin cambiarlas.
-- 3. public.rs_mi_baneo(): el juego pregunta si la cuenta actual esta
--    baneada, hasta cuando y por que. Solo devuelve datos de uno mismo.
-- 4. El guardian de perfiles trata baneado_hasta y baneo_motivo igual que
--    baneado (solo profesor de su grado o desarrollador los cambian).
-- 5. Llave revocada: al desactivar (activa = false) o borrar una llave de
--    privado.llaves_acceso, las cuentas creadas con ella quedan baneadas
--    sin fecha con motivo 'Llave revocada'. Si se reactiva la llave, se les
--    quita ese baneo (solo el que puso la llave, no otros).
--
-- PRECONDICION: migracion 20261211100000 (llaves) aplicada.
-- NO APLICAR SIN AUTORIZACION: la duena la pega en el SQL Editor.
-- Prueba: supabase/tests/baneo_temporal.sql (solo local).
-- Reversion: al final del archivo.
-- =====================================================================

do $$
begin
  if to_regclass('privado.llaves_acceso') is null or to_regclass('privado.llaves_usos') is null then
    raise exception 'PRECONDICION: falta la migracion 20261211100000 (llaves de acceso).';
  end if;
  if to_regprocedure('privado.rs_baneado(uuid)') is null then
    raise exception 'PRECONDICION: falta privado.rs_baneado (migracion 20261210100000).';
  end if;
end
$$;

-- 1. Columnas
alter table public.perfiles add column if not exists baneado_hasta timestamptz;
alter table public.perfiles add column if not exists baneo_motivo text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'perfiles_baneo_motivo_largo') then
    alter table public.perfiles add constraint perfiles_baneo_motivo_largo
      check (baneo_motivo is null or length(baneo_motivo) <= 120);
  end if;
end
$$;

-- 2. Regla del baneo activo (misma firma; las politicas no cambian)
create or replace function privado.rs_baneado(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select p.baneado and (p.baneado_hasta is null or p.baneado_hasta > now())
    from public.perfiles p where p.id = p_uid
  ), false);
$$;

-- 3. Estado del baneo de la cuenta actual
create or replace function privado.rs_mi_baneo_datos()
returns table (baneado boolean, hasta timestamptz, motivo text)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p.baneado and (p.baneado_hasta is null or p.baneado_hasta > now()), false),
         case when p.baneado then p.baneado_hasta end,
         case when p.baneado then p.baneo_motivo end
  from public.perfiles p
  where p.id = (select auth.uid());
$$;
revoke all on function privado.rs_mi_baneo_datos() from public, anon, authenticated;
grant execute on function privado.rs_mi_baneo_datos() to authenticated;

create or replace function public.rs_mi_baneo()
returns table (baneado boolean, hasta timestamptz, motivo text)
language sql
stable
security invoker
set search_path = ''
as $$ select * from privado.rs_mi_baneo_datos(); $$;
revoke all on function public.rs_mi_baneo() from public, anon;
grant execute on function public.rs_mi_baneo() to authenticated;

-- 4. Guardian de perfiles (igual al de produccion + columnas nuevas del baneo)
create or replace function public.rs_guardia_perfiles()
returns trigger
language plpgsql
security definer
set search_path = public, privado
as $$
declare
  mi_rol   text := privado.rs_mi_rol();
  mi_plan  text := (select plan from public.perfiles where id = auth.uid());
  cambio   text := '';
  jwt_role text := nullif(auth.role(), '');
begin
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
  if new.baneado is distinct from old.baneado
     or new.baneado_hasta is distinct from old.baneado_hasta
     or new.baneo_motivo is distinct from old.baneo_motivo then
    cambio := coalesce(nullif(cambio,'')||', ','')||'baneado';
  end if;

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
-- En produccion el trigger ya existe; se vuelve a crear igual por si falta.
drop trigger if exists rs_guardia_perfiles_trg on public.perfiles;
create trigger rs_guardia_perfiles_trg
  before update on public.perfiles
  for each row execute function public.rs_guardia_perfiles();

-- 5. Llave revocada: sin acceso para las cuentas creadas con ella
create or replace function privado.rs_llave_revocada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or (old.activa and not new.activa) then
    update public.perfiles p
       set baneado = true, baneado_hasta = null, baneo_motivo = 'Llave revocada'
     where p.id in (select u.user_id from privado.llaves_usos u where u.codigo = old.codigo);
  elsif not old.activa and new.activa then
    update public.perfiles p
       set baneado = false, baneado_hasta = null, baneo_motivo = null
     where p.baneo_motivo = 'Llave revocada'
       and p.id in (select u.user_id from privado.llaves_usos u where u.codigo = new.codigo);
  end if;
  return coalesce(new, old);
end;
$$;
revoke all on function privado.rs_llave_revocada() from public, anon, authenticated;

drop trigger if exists rs_llave_revocada_trg on privado.llaves_acceso;
create trigger rs_llave_revocada_trg
  after update of activa or delete on privado.llaves_acceso
  for each row execute function privado.rs_llave_revocada();

-- -- VERIFICACION (solo lectura; correr despues de aplicar) -------------
-- select column_name from information_schema.columns
--  where table_schema = 'public' and table_name = 'perfiles'
--    and column_name in ('baneado_hasta', 'baneo_motivo');            -- 2 filas
-- select tgname from pg_trigger where tgname = 'rs_llave_revocada_trg'; -- 1 fila
-- select has_function_privilege('anon', 'public.rs_mi_baneo()', 'execute');          -- false
-- select has_function_privilege('authenticated', 'public.rs_mi_baneo()', 'execute'); -- true

-- =====================================================================
-- REVERSION:
--   drop trigger if exists rs_llave_revocada_trg on privado.llaves_acceso;
--   drop function if exists privado.rs_llave_revocada(), public.rs_mi_baneo(),
--     privado.rs_mi_baneo_datos();
--   volver a crear privado.rs_baneado y public.rs_guardia_perfiles como en
--   20261210100000 (sin las columnas nuevas) y luego:
--   alter table public.perfiles drop column if exists baneado_hasta,
--     drop column if exists baneo_motivo;
-- =====================================================================
