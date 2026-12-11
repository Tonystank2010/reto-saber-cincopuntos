-- =====================================================================
-- Llave de acceso tambien para el juego local (11-dic-2026, pedido de la duena)
-- supabase/migrations/20261211140000_llave_local.sql
--
-- El juego guarda la cuenta en el dispositivo y puede jugar sin internet.
-- Con esto, la cuenta local tambien depende de su llave:
--   * public.rs_llave_estado(codigo): 'activa', 'desactivada' o 'no_existe'.
--     El juego la consulta cada cierto tiempo con la llave guardada en la
--     cuenta; si la llave se desactiva o se borra, bloquea el juego en ese
--     dispositivo aunque la cuenta no tenga sesion en la nube. No gasta la
--     llave y solo responde a quien ya conoce el codigo.
--   * public.rs_mi_llave(): la llave con la que se creo la cuenta en la nube
--     (para guardarla en un dispositivo nuevo).
--   * public.rs_reclamar_llave(codigo): para una cuenta que no tiene llave
--     (creada antes de las llaves) o cuya llave fue desactivada: gasta una
--     llave valida y la asocia a la cuenta. Si la cuenta estaba sin acceso
--     por 'Llave revocada', se le devuelve el acceso.
--
-- PRECONDICION: migraciones 20261211100000 (llaves) y 20261211130000 (baneo).
-- NO APLICAR SIN AUTORIZACION: la duena la pega en el SQL Editor.
-- Prueba: supabase/tests/llave_local.sql (solo local).
-- =====================================================================

do $$
begin
  if to_regclass('privado.llaves_usos') is null then
    raise exception 'PRECONDICION: falta la migracion 20261211100000 (llaves de acceso).';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'perfiles' and column_name = 'baneo_motivo') then
    raise exception 'PRECONDICION: falta la migracion 20261211130000 (baneo con fecha).';
  end if;
end
$$;

-- 1. Estado de una llave (sin gastarla)
create or replace function privado.rs_llave_estado_datos(p_codigo text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case when l.activa then 'activa' else 'desactivada' end
       from privado.llaves_acceso l
      where l.codigo = upper(btrim(coalesce(p_codigo, '')))),
    'no_existe');
$$;
revoke all on function privado.rs_llave_estado_datos(text) from public, anon, authenticated;
grant execute on function privado.rs_llave_estado_datos(text) to anon, authenticated;

create or replace function public.rs_llave_estado(p_codigo text)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when p_codigo is null or length(p_codigo) > 24 then 'no_existe'
    else privado.rs_llave_estado_datos(p_codigo)
  end;
$$;
revoke all on function public.rs_llave_estado(text) from public;
grant execute on function public.rs_llave_estado(text) to anon, authenticated;

-- 2. La llave de la cuenta actual
create or replace function privado.rs_mi_llave_datos()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.codigo from privado.llaves_usos u where u.user_id = (select auth.uid());
$$;
revoke all on function privado.rs_mi_llave_datos() from public, anon, authenticated;
grant execute on function privado.rs_mi_llave_datos() to authenticated;

create or replace function public.rs_mi_llave()
returns text
language sql
stable
security invoker
set search_path = ''
as $$ select privado.rs_mi_llave_datos(); $$;
revoke all on function public.rs_mi_llave() from public, anon;
grant execute on function public.rs_mi_llave() to authenticated;

-- 3. Asociar una llave nueva a la cuenta actual
create or replace function privado.rs_reclamar_llave_datos(p_codigo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cod text := upper(btrim(coalesce(p_codigo, '')));
  v_actual text;
begin
  if v_uid is null or length(v_cod) > 24 then
    return false;
  end if;
  select u.codigo into v_actual from privado.llaves_usos u where u.user_id = v_uid;
  -- ya tiene esa misma llave y sigue activa: nada que hacer
  if v_actual = v_cod and exists (select 1 from privado.llaves_acceso l where l.codigo = v_cod and l.activa) then
    return true;
  end if;
  -- ya tiene otra llave activa: no se cambia
  if v_actual is not null and exists (select 1 from privado.llaves_acceso l where l.codigo = v_actual and l.activa) then
    return false;
  end if;
  -- la llave nueva debe servir; se bloquea la fila para no gastarla dos veces a la vez
  perform 1 from privado.llaves_acceso l
   where l.codigo = v_cod and l.activa and l.usos < l.usos_max and (l.vence is null or l.vence > now())
   for update;
  if not found then
    return false;
  end if;
  update privado.llaves_acceso set usos = usos + 1 where codigo = v_cod;
  insert into privado.llaves_usos (user_id, codigo) values (v_uid, v_cod)
    on conflict (user_id) do update set codigo = excluded.codigo, usado = now();
  update public.perfiles
     set baneado = false, baneado_hasta = null, baneo_motivo = null
   where id = v_uid and baneo_motivo = 'Llave revocada';
  return true;
end;
$$;
revoke all on function privado.rs_reclamar_llave_datos(text) from public, anon, authenticated;
grant execute on function privado.rs_reclamar_llave_datos(text) to authenticated;

create or replace function public.rs_reclamar_llave(p_codigo text)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select privado.rs_reclamar_llave_datos(p_codigo); $$;
revoke all on function public.rs_reclamar_llave(text) from public, anon;
grant execute on function public.rs_reclamar_llave(text) to authenticated;

-- 4. Guardia de perfiles: igual que en 20261211130000, mas una excepcion
--    para salir de 'Llave revocada' despues de reclamar una llave activa.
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

  -- Llave local: quien ya tiene asociada una llave activa (rs_reclamar_llave)
  -- puede salir del bloqueo 'Llave revocada'. Solo esa transicion, solo su fila.
  if cambio = 'baneado' and new.id = auth.uid()
     and old.baneo_motivo = 'Llave revocada'
     and not new.baneado and new.baneado_hasta is null and new.baneo_motivo is null
     and exists (select 1 from privado.llaves_usos u
                   join privado.llaves_acceso l on l.codigo = u.codigo
                  where u.user_id = new.id and l.activa) then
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
drop trigger if exists rs_guardia_perfiles_trg on public.perfiles;
create trigger rs_guardia_perfiles_trg
  before update on public.perfiles
  for each row execute function public.rs_guardia_perfiles();

-- -- VERIFICACION (solo lectura; correr despues de aplicar) -------------
-- select public.rs_llave_estado('RS-PRUE-BA00-0000');                         -- no_existe
-- select has_function_privilege('anon', 'public.rs_reclamar_llave(text)', 'execute'); -- false
-- select has_function_privilege('anon', 'public.rs_mi_llave()', 'execute');           -- false

-- =====================================================================
-- REVERSION:
--   drop function if exists public.rs_llave_estado(text), public.rs_mi_llave(),
--     public.rs_reclamar_llave(text), privado.rs_llave_estado_datos(text),
--     privado.rs_mi_llave_datos(), privado.rs_reclamar_llave_datos(text);
-- =====================================================================
