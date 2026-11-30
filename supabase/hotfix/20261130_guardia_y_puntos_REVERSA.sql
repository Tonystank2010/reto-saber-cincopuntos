-- =====================================================================
-- REVERSA del hotfix 20261130_guardia_y_puntos.sql
-- Usar SOLO si el hotfix causa un problema. Deja la base como estaba
-- antes del hotfix (definicion copiada de produccion el 2026-11-30).
-- OJO: esto REABRE la falla del guardia (cualquier usuario con sesion
-- puede cambiarse plan, rol y grado). Corregir y volver a aplicar pronto.
-- Borra la tabla rs_ops_puntos (solo guarda ids de operaciones de puntos;
-- los puntos ya sumados en perfiles.puntos se conservan).
-- =====================================================================

begin;

create or replace function public.rs_guardia_perfiles()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  mi_rol   text := public.rs_mi_rol();
  baneo    boolean := public.rs_baneado(auth.uid());
  cambio   text := '';
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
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

  if mi_rol = 'admin' then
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
$function$;

drop function if exists public.rs_registrar_puntos(uuid, integer);
drop table if exists public.rs_ops_puntos;

commit;
