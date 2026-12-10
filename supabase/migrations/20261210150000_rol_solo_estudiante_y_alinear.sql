-- =====================================================================
-- H3 (respaldo y recuperacion) + correccion de seguridad (10-dic-2026)
--
-- 1. SEGURIDAD (cambia produccion): en produccion, public.handle_new_user()
--    copiaba el rol desde raw_user_meta_data, que escribe la propia persona
--    al registrarse (signUp con options.data). Con la clave publica del
--    proyecto cualquiera podia crear una cuenta con
--    {"rol":"profesor","grado":"11"} y, por las politicas de perfiles y
--    progreso, ver correo, nombre y progreso de los estudiantes de ese grado
--    y banearlos. Se reproduce en Postgres local (supabase/tests/
--    rol_solo_estudiante.sql). A 10-dic no hay ninguna cuenta con rol distinto
--    de estudiante, asi que no se aprovecho.
--    Correccion: toda cuenta nueva nace como 'estudiante'. El rol profesor
--    lo asigna solo la duena desde la base de datos (rs_guardia_perfiles ya
--    impide que alguien cambie su propio rol).
--
-- 2. ALINEACION (no cambia produccion): al reconstruir la base desde
--    supabase/migrations/ en una base vacia (ensayo de recuperacion de H3)
--    aparecieron diferencias con produccion. Este bloque deja la base
--    reconstruida igual que produccion; en produccion cada sentencia es un
--    no-op porque ya esta en ese estado:
--      - perfiles.created_at se llama creado_en en produccion;
--      - perfiles.puntos es integer y admite null; perfiles.rol admite null
--        (tiene default 'estudiante' y check de valores);
--      - progreso.datos y push_suscripciones.claves: not null default '{}';
--      - push_suscripciones.usuario: not null;
--      - EXECUTE revocado a public/anon/authenticated en las funciones de
--        trigger handle_new_user, rs_cupo_usuarios, rs_guardia_perfiles y
--        rs_guardia_puntos.
--
-- Idempotente. Sin datos: no crea, mueve ni borra filas.
-- No se aplica sola: la duena la pega en el SQL Editor de Supabase.
-- Reversion de la parte 1: volver a crear handle_new_user con el case de rol
-- (no recomendado).
-- =====================================================================

-- 1. Rol siempre 'estudiante' al registrarse ---------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, email, nombre, rol, grado)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    'estudiante',
    nullif(new.raw_user_meta_data->>'grado', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 2. Alineacion de la base reconstruida con produccion ------------------
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'perfiles' and column_name = 'created_at')
     and not exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'perfiles' and column_name = 'creado_en') then
    alter table public.perfiles rename column created_at to creado_en;
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'perfiles' and column_name = 'puntos'
               and data_type = 'bigint') then
    alter table public.perfiles alter column puntos type integer;
  end if;
end
$$;

alter table public.perfiles alter column puntos drop not null;
alter table public.perfiles alter column rol drop not null;

alter table public.progreso alter column datos set default '{}'::jsonb;
update public.progreso set datos = '{}'::jsonb where datos is null;
alter table public.progreso alter column datos set not null;

alter table public.push_suscripciones alter column claves set default '{}'::jsonb;
update public.push_suscripciones set claves = '{}'::jsonb where claves is null;
alter table public.push_suscripciones alter column claves set not null;
alter table public.push_suscripciones alter column usuario set not null;

revoke execute on function public.handle_new_user()     from public, anon, authenticated;
revoke execute on function public.rs_cupo_usuarios()    from public, anon, authenticated;
revoke execute on function public.rs_guardia_perfiles() from public, anon, authenticated;
revoke execute on function public.rs_guardia_puntos()   from public, anon, authenticated;

-- VERIFICACION ----------------------------------------------------------
do $$
declare f text;
begin
  if position('raw_user_meta_data->>''rol''' in
       (select prosrc from pg_proc where oid = 'public.handle_new_user()'::regprocedure)) > 0 then
    raise exception 'VERIFICACION: handle_new_user sigue leyendo el rol de los metadatos';
  end if;
  foreach f in array array['public.handle_new_user()', 'public.rs_cupo_usuarios()',
                           'public.rs_guardia_perfiles()', 'public.rs_guardia_puntos()'] loop
    if has_function_privilege('anon', f, 'execute')
       or has_function_privilege('authenticated', f, 'execute') then
      raise exception 'VERIFICACION: % sigue ejecutable por anon o authenticated', f;
    end if;
  end loop;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'perfiles' and column_name = 'creado_en') then
    raise exception 'VERIFICACION: falta perfiles.creado_en';
  end if;
end
$$;
