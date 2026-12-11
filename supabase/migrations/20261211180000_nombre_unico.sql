-- v130 (11-dic, pedido de la duena): el nombre de usuario (el que ven los demas en la Liga) no se
-- puede repetir entre cuentas nuevas, sin importar mayusculas ni espacios sobrantes.
-- NO SE APLICA SOLO: la duena lo pega en el SQL Editor de Supabase. Solo afecta registros nuevos.

create or replace function privado.rs_nombre_unico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n text := lower(trim(coalesce(new.raw_user_meta_data ->> 'nombre', '')));
begin
  if n <> '' and exists (
    select 1 from auth.users u
    where u.id <> new.id
      and lower(trim(coalesce(u.raw_user_meta_data ->> 'nombre', ''))) = n
  ) then
    raise exception 'Ese nombre de usuario ya esta utilizado.' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke all on function privado.rs_nombre_unico() from public, anon, authenticated;

drop trigger if exists rs_nombre_unico on auth.users;
create trigger rs_nombre_unico
  before insert on auth.users
  for each row execute function privado.rs_nombre_unico();

-- VERIFICACION (solo lectura): nombres que ya se repiten (las cuentas existentes no se tocan).
--   select lower(trim(raw_user_meta_data ->> 'nombre')) as nombre, count(*)
--   from auth.users where coalesce(raw_user_meta_data ->> 'nombre', '') <> ''
--   group by 1 having count(*) > 1;
