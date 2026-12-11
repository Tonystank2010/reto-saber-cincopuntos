-- v128 (11-dic, pedido de la duena): un correo o uno "similar" no puede registrarse dos veces.
-- "Similar" = mismo correo cambiando mayusculas, el sufijo +algo, o los puntos en Gmail
-- (a.b@gmail.com = ab@gmail.com). NO SE APLICA SOLO: la duena lo pega en el SQL Editor de Supabase.
-- Solo bloquea registros NUEVOS; las cuentas que ya existen no se tocan.

create or replace function privado.correo_normalizado(p_correo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(lower(trim(p_correo)), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(trim(p_correo)), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else split_part(split_part(lower(trim(p_correo)), '@', 1), '+', 1) || '@' || split_part(lower(trim(p_correo)), '@', 2)
  end;
$$;

create or replace function privado.rs_correo_unico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from auth.users u
    where u.id <> new.id
      and privado.correo_normalizado(u.email) = privado.correo_normalizado(new.email)
  ) then
    raise exception 'Ese correo ya esta utilizado por otra cuenta.' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke all on function privado.rs_correo_unico() from public, anon, authenticated;

drop trigger if exists rs_correo_unico on auth.users;
create trigger rs_correo_unico
  before insert on auth.users
  for each row execute function privado.rs_correo_unico();

-- VERIFICACION (solo lectura): correos que ya chocan entre si (para que la duena los revise).
--   select privado.correo_normalizado(email) as base, count(*) as cuantas
--   from auth.users group by 1 having count(*) > 1;
--   -- esperado: ninguna fila
-- Prueba: registrar a.b@gmail.com cuando ya existe ab@gmail.com debe fallar con "ya esta utilizado".
