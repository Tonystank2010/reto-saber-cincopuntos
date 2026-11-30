-- MIGRACION v84 - puntuacion confiable del lado del servidor (PROPUESTA REVISABLE).
-- Estado: NO aplicada. Es un archivo de revision; no ejecutar en produccion sin
-- decidirlo antes (afecta como se otorgan puntos).
--
-- Problema que resuelve: la tabla `progreso` guarda el estado completo en un
-- jsonb editable por el dueno de la fila (RLS), y `perfiles.puntos` se limita
-- con el guardian rs_guardia_puntos (max +500 por actualizacion), pero el
-- cliente sigue siendo quien propone el total. Para ligas competitivas hace
-- falta que el servidor calcule el total de forma atomica e idempotente.
--
-- Diseno:
--   1. `rs_ops_puntos` guarda los identificadores de operacion ya aplicados
--      (clave primaria = id de operacion): reenviar la misma operacion no
--      suma dos veces (idempotencia).
--   2. `rs_registrar_puntos(p_op, p_delta)` inserta la operacion y, solo si es
--      nueva, suma el delta en una unica instruccion UPDATE con techo de +500
--      y tope total de 1.000.000. Atomica: sin lecturas intermedias.
--   3. El cliente NUNCA envia un total: envia (id de operacion, delta) y el
--      servidor devuelve el total resultante.
--   4. RLS: el dueno de la operacion solo lee sus propias filas; nadie puede
--      escribir en rs_ops_puntos por fuera de la funcion (security definer).
--
-- Uso previsto desde el cliente (cuando se decida activar):
--   select puntos from public.rs_registrar_puntos(gen_random_uuid(), 30);

create table if not exists public.rs_ops_puntos (
  op uuid primary key,
  usuario uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now()
);

alter table public.rs_ops_puntos enable row level security;

drop policy if exists rs_ops_puntos_propias on public.rs_ops_puntos;
create policy rs_ops_puntos_propias on public.rs_ops_puntos
  for select using (auth.uid() = usuario);

create or replace function public.rs_registrar_puntos(p_op uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  aplicada boolean;
  total integer;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;
  if p_delta is null or p_delta < 0 or p_delta > 500 then
    raise exception 'Delta invalido';
  end if;

  insert into public.rs_ops_puntos (op, usuario)
  values (p_op, auth.uid())
  on conflict (op) do nothing;

  select exists (
    select 1 from public.rs_ops_puntos
    where op = p_op and usuario = auth.uid() and creado < now() - interval '1 second'
  ) into aplicada;

  update public.perfiles
    set puntos = least(
      coalesce(puntos, 0) + case when aplicada then p_delta else 0 end,
      1000000
    )
    where id = auth.uid() and baneado = false
    returning puntos into total;

  if total is null then
    raise exception 'Sin perfil valido';
  end if;
  return total;
end;
$$;

revoke all on function public.rs_registrar_puntos(uuid, integer) from anon;
grant execute on function public.rs_registrar_puntos(uuid, integer) to authenticated;
