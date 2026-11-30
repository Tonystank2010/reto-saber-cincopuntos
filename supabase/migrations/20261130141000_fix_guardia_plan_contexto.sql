-- Distingue el rol JWT del cliente del propietario efectivo SECURITY DEFINER.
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
