-- M6 (plan de agentes, decision H5 del dueno: ACTIVAR) - puntuacion confiable
-- del lado del servidor. Version aplicable de
-- supabase/migraciones/v84-puntos-servidor.sql (propuesta), con la correccion de
-- la idempotencia: la propuesta comparaba `creado < now() - interval '1 second'`,
-- lo que dejaba sumar 0 a una operacion nueva y volver a sumar una repetida
-- despues de 1 segundo (invertido). Aqui la operacion se marca como nueva con
-- `insert ... returning`: si devuelve fila es nueva (se suma); si no, ya estaba
-- aplicada y se devuelve el total actual sin sumar (idempotente y atomico).
--
-- Diseno:
--   1. `rs_ops_puntos` guarda los identificadores de operacion ya aplicados
--      (clave primaria = id de operacion): reenviar la misma operacion no suma
--      dos veces.
--   2. `rs_registrar_puntos(p_op, p_delta)` inserta la operacion y, solo si es
--      nueva, suma el delta en una unica instruccion UPDATE (atomica, sin
--      lecturas intermedias), con tope total de 1.000.000. El delta valido va
--      de 1 a 500; el guardian rs_guardia_puntos sigue actuando sobre perfiles.
--   3. El cliente NUNCA envia un total: envia (id de operacion, delta) y el
--      servidor devuelve el total resultante.
--   4. RLS: el dueno de la operacion solo lee sus propias filas; nadie puede
--      escribir en rs_ops_puntos por fuera de la funcion (security definer).
--
-- Uso desde el cliente (Reto-Saber.html v86):
--   sb.rpc('rs_registrar_puntos', {p_op: <uuid>, p_delta: <1..500>})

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

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--   select count(*) from pg_tables where tablename='rs_ops_puntos';
--     -> 1
--   select relrowsecurity from pg_class where relname='rs_ops_puntos';
--     -> true
--   Prueba atomica e idempotente (con sesion de un usuario de prueba):
--     begin; set local role authenticated;
--       select public.rs_registrar_puntos(gen_random_uuid(), 30);  -> total + 30
--       select public.rs_registrar_puntos(<mismo op>, 30);         -> mismo total (no suma)
--       select public.rs_registrar_puntos(gen_random_uuid(), 600); -> ERROR 'Delta invalido'
--     rollback;
--   select has_function_privilege('anon', 'public.rs_registrar_puntos(uuid,integer)', 'EXECUTE');
--     -> false   (solo authenticated puede ejecutarla)
--   Reenvio de una operacion de OTRO usuario con su mismo id:
--     -> inserta fila nueva con SU uid; no altera el total de nadie mas.
-- =====================================================================
