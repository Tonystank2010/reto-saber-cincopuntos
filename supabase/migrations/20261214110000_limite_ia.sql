-- =====================================================================
-- 14 de diciembre de 2026 - M18 DEL PLAN DEL 13: LIMITE DIARIO DE LA IA
-- (ASISTENTE NEMOTRON VIA OPENROUTER, api/nemotron.js)
--
-- Problema: hoy el tope de 8 peticiones por minuto vive en la memoria de
-- cada instancia de la funcion serverless (map `solicitudes`), asi que
-- se reinicia en cada arranque frio y no frena el gasto real de la clave
-- de OpenRouter.
--
-- Que hace: crea la tabla public.uso_ia (usuario, dia, conteo): una fila
-- por usuario y por dia. La funcion privado.rs_ia_usar(usuario, limite)
-- incrementa el conteo de forma atomica (insert ... on conflict do
-- update) y devuelve si todavia queda cupo (20 consultas al dia por
-- estudiante por defecto). El dia se calcula en la hora de Colombia
-- (America/Bogota) para que el limite corte a medianoche local.
--
-- RLS: activada y SIN politicas para clientes. El plan pide que el
-- cliente no lea ni escriba la tabla directamente: sin politicas, anon y
-- authenticated no ven ni pueden escribir nada (y ademas la tabla se
-- revoca abajo). El unico camino es la funcion, ejecutada por el
-- servidor de Vercel con la clave de servicio. Si mas adelante se
-- quiere que el estudiante vea su propio consumo (cuantas consultas le
-- quedan), la politica seria SOLO de SELECT y con el patron del linter:
--   create policy uso_ia_ver_propia on public.uso_ia
--     for select to authenticated
--     using (usuario = (select auth.uid()));
-- Hoy NO se crea: el plan dice lectura prohibida para el cliente.
--
-- Patron de exposicion (mismo de rs_resumen_acudientes, 11100000):
--   * privado.rs_ia_usar(): SECURITY DEFINER, search_path vacia,
--     EXECUTE solo para service_role.
--   * public.rs_ia_usar(): envoltorio SECURITY INVOKER, EXECUTE solo
--     para service_role. Es la que llamara api/nemotron.js por RPC con
--     la clave de servicio (service_role aparece en PostgREST; privado
--     no, por eso hace falta el envoltorio en public).
--
-- QUE CAMBIA EN api/nemotron.js (lo integra Claude; aqui NO se toca ese
-- archivo ni se ponen claves en el repo):
--   1. Quitar el map `solicitudes` y LIMITE_POR_MINUTO (o dejarlo como
--      tope de rafaga adicional: maximo 1 peticion por segundo).
--   2. Despues de validar el token del usuario (ya se hace), llamar
--      antes de gastar la clave de OpenRouter:
--        const { data: queda, error } = await supabaseAdmin.rpc(
--          'rs_ia_usar', { p_usuario: user.id, p_limite: 20 })
--      con un cliente Supabase creado con la clave de servicio
--      (process.env.SUPABASE_SERVICE_ROLE_KEY, variable de entorno en
--      Vercel, NUNCA en el repo).
--   3. Si queda === false, responder 429 con un mensaje de limite
--      diario. Si hay error de la base, responder 503 (fallar cerrado).
--
-- PASOS PREVIOS (persona duena):
--   1. Backup (Database > Backups).
--   2. Ejecutar este archivo en el SQL Editor.
--   3. Correr la prueba pgTAP supabase/tests/limite_ia.sql SOLO en
--      Postgres local o una instancia desechable (nunca en produccion).
-- Requisitos: esquema `privado` (ya presente en produccion).
-- Idempotente: se puede ejecutar varias veces.
-- Prohibido ejecutar SQL remoto desde los agentes: lo aplica la duena.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES (fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'privado') then
    raise exception 'PRECONDICION: no existe el esquema privado; aplicar antes 20261130134000_endurecer_helpers.sql.';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    raise exception 'PRECONDICION: no existe el rol service_role; ejecutar solo en un proyecto Supabase.';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1) TABLA: una fila por usuario y dia
-- ---------------------------------------------------------------------
create table if not exists public.uso_ia (
  usuario uuid not null references auth.users (id) on delete cascade,
  dia     date not null,
  conteo  integer not null default 0 check (conteo >= 0),
  constraint uso_ia_pkey primary key (usuario, dia)
);

alter table public.uso_ia enable row level security;

-- Sin politicas RLS para clientes: ni anon ni authenticated pueden leer
-- ni escribir. El servidor con service_role no pasa por RLS (bypass).
-- Privilegios explicitos, por si el proyecto cambia los default
-- privileges:
revoke all on public.uso_ia from anon, authenticated;
revoke all on public.uso_ia from public;

-- ---------------------------------------------------------------------
-- 2) FUNCION DE CONTEO (privado, definer, search_path vacia)
-- ---------------------------------------------------------------------
create or replace function privado.rs_ia_usar(p_usuario uuid, p_limite integer default 20)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dia    date;
  v_conteo integer;
begin
  if p_usuario is null then
    raise exception 'usuario requerido';
  end if;
  if p_limite is null or p_limite < 1 or p_limite > 200 then
    raise exception 'limite fuera de rango (1 a 200)';
  end if;

  v_dia := (now() at time zone 'America/Bogota')::date;

  insert into public.uso_ia as u (usuario, dia, conteo)
  values (p_usuario, v_dia, 1)
  on conflict (usuario, dia)
  do update set conteo = u.conteo + 1
  returning conteo into v_conteo;

  return v_conteo <= p_limite;
end;
$$;

revoke all on function privado.rs_ia_usar(uuid, integer) from public, anon, authenticated;
grant execute on function privado.rs_ia_usar(uuid, integer) to service_role;

-- ---------------------------------------------------------------------
-- 3) ENVOLTORIO PUBLICO (invoker; llamable por RPC con la clave de
--    servicio; el cuerpo protegido vive en privado)
-- ---------------------------------------------------------------------
create or replace function public.rs_ia_usar(p_usuario uuid, p_limite integer default 20)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select privado.rs_ia_usar(p_usuario, p_limite); $$;

revoke all on function public.rs_ia_usar(uuid, integer) from public, anon, authenticated;
grant execute on function public.rs_ia_usar(uuid, integer) to service_role;

-- ---------------------------------------------------------------------
-- 4) INDICE AUXILIAR: no hace falta mas alla de la PK (usuario, dia),
--    que ya resuelve la unica consulta (por usuario y dia).
-- ---------------------------------------------------------------------

-- VERIFICACION: falla si algo no quedo bien
do $$
begin
  if (select relrowsecurity from pg_class
       where oid = 'public.uso_ia'::regclass) is not true then
    raise exception 'VERIFICACION: public.uso_ia debe tener RLS activado';
  end if;
  if (select count(*) from pg_policies
       where schemaname = 'public' and tablename = 'uso_ia') <> 0 then
    raise exception 'VERIFICACION: uso_ia no debe tener politicas para clientes';
  end if;
  if has_table_privilege('anon', 'public.uso_ia', 'select, insert, update, delete')
     or has_table_privilege('authenticated', 'public.uso_ia', 'select, insert, update, delete') then
    raise exception 'VERIFICACION: el cliente no debe tener privilegios sobre uso_ia';
  end if;
  if not exists (select 1 from pg_constraint
       where conrelid = 'public.uso_ia'::regclass
         and conname in ('uso_ia_pkey', 'uso_ia_conteo_check')
       having count(*) = 2) then
    raise exception 'VERIFICACION: faltan la PK (usuario, dia) o el CHECK de conteo';
  end if;
  if (select prosecdef from pg_proc
       where proname = 'rs_ia_usar'
         and pronamespace = 'privado'::regnamespace) is not true then
    raise exception 'VERIFICACION: privado.rs_ia_usar debe ser SECURITY DEFINER';
  end if;
  if (select prosecdef from pg_proc
       where proname = 'rs_ia_usar'
         and pronamespace = 'public'::regnamespace) is not false then
    raise exception 'VERIFICACION: public.rs_ia_usar debe ser SECURITY INVOKER';
  end if;
  if (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
       where proname = 'rs_ia_usar'
         and pronamespace = 'privado'::regnamespace) <> '' then
    raise exception 'VERIFICACION: la search_path de privado.rs_ia_usar debe quedar vacia';
  end if;
  if has_function_privilege('anon', 'public.rs_ia_usar(uuid, integer)', 'execute')
     or has_function_privilege('authenticated', 'public.rs_ia_usar(uuid, integer)', 'execute') then
    raise exception 'VERIFICACION: public.rs_ia_usar solo debe ser ejecutable por service_role';
  end if;
  if not has_function_privilege('service_role', 'public.rs_ia_usar(uuid, integer)', 'execute') then
    raise exception 'VERIFICACION: service_role debe poder ejecutar public.rs_ia_usar';
  end if;
end
$$;
