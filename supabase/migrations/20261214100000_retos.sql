-- =====================================================================
-- 14 de diciembre de 2026 - M15 DEL PLAN DEL 13: TABLA `retos`
-- (DUELO EN TIEMPO REAL CONTRA UN RIVAL REAL)
--
-- Diseno: docs/planeacion/DISENO-DUELO-TIEMPO-REAL.md
--
-- Que hace: crea la tabla public.retos, donde el juego deja una
-- invitacion de duelo cuando el rival no esta en linea (el aviso en vivo
-- por el canal rs63inv:<id> es de Claude, con Supabase Realtime). Cada
-- fila es un reto: quien reta, quien es retado, el codigo de la sala y
-- el estado. El rival acepta o rechaza; si nadie responde antes de
-- `vence` (60 segundos), el reto caduca y el retador puede jugar contra
-- el rival simulado.
--
-- RLS: solo los dos participantes leen y escriben SU reto. Las
-- politicas comparan con (select auth.uid()) para que Postgres la
-- evalue una sola vez por consulta (patron del linter y de la
-- 20261130135000_rendimiento_rls.sql). anon no tiene ninguna politica:
-- no ve ni puede escribir nada.
--
-- Limpieza de retos vencidos: privado.rs_limpiar_retos() marca los
-- pendientes vencidos como 'caducado' y borra los terminados con mas de
-- 24 horas. Es SECURITY DEFINER en `privado` con search_path vacia;
-- EXECUTE solo para service_role. Sin cron programado todavia: la
-- forma de invocarla (cron propio o llamada desde enviar-push) se
-- decide cuando se integre el duelo en el juego.
--
-- Nota de alcance (diseno, seccion Riesgos): que solo se pueda retar a
-- rivales de la misma liga y el bloqueo de quien reta de mas se
-- aplican en el juego y en enviar-push, no en esta tabla.
--
-- PASOS PREVIOS (persona duena):
--   1. Backup (Database > Backups).
--   2. Ejecutar este archivo en el SQL Editor.
--   3. Correr la prueba pgTAP supabase/tests/retos.sql SOLO en Postgres
--      local o una instancia desechable (nunca en produccion).
-- Requisitos: la extension pgcrypto (gen_random_uuid) y el esquema
-- `privado`, ya presentes en produccion.
-- Idempotente: se puede ejecutar varias veces.
-- Prohibido ejecutar SQL remoto desde los agentes: lo aplica la duena.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES (fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regprocedure('extensions.gen_random_uuid()') is null then
    raise exception 'PRECONDICION: no existe extensions.gen_random_uuid(); habilitar pgcrypto.';
  end if;
  if not exists (select 1 from pg_namespace where nspname = 'privado') then
    raise exception 'PRECONDICION: no existe el esquema privado; aplicar antes 20261130134000_endurecer_helpers.sql.';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1) TABLA
-- ---------------------------------------------------------------------
create table if not exists public.retos (
  id         uuid primary key default extensions.gen_random_uuid(),
  retador    uuid not null references auth.users (id) on delete cascade,
  retado     uuid not null references auth.users (id) on delete cascade,
  codigo     text not null check (codigo <> ''),
  estado     text not null default 'pendiente'
             check (estado in ('pendiente', 'aceptado', 'rechazado', 'caducado', 'cancelado')),
  creado     timestamptz not null default now(),
  vence      timestamptz not null default now() + interval '60 seconds',
  respondido timestamptz,
  constraint retos_participantes_check check (retador <> retado)
);

alter table public.retos enable row level security;

-- ---------------------------------------------------------------------
-- 2) RLS: solo los dos participantes leen y escriben su reto
-- ---------------------------------------------------------------------
drop policy if exists retos_ver_participantes on public.retos;
drop policy if exists retos_crear_retador on public.retos;
drop policy if exists retos_responder_participantes on public.retos;

create policy retos_ver_participantes on public.retos
  for select to authenticated
  using (
    retador = (select auth.uid())
    or retado = (select auth.uid())
  );

create policy retos_crear_retador on public.retos
  for insert to authenticated
  with check (
    retador = (select auth.uid())
    and retado <> (select auth.uid())
  );

create policy retos_responder_participantes on public.retos
  for update to authenticated
  using (
    retador = (select auth.uid())
    or retado = (select auth.uid())
  )
  with check (
    retador = (select auth.uid())
    or retado = (select auth.uid())
  );

-- Sin politica de DELETE: nadie borra retos desde la API. La limpieza
-- corre por dentro de privado.rs_limpiar_retos() (definer).
-- Sin politica para anon: no ve ni escribe nada.

-- ---------------------------------------------------------------------
-- 3) INDICES (consulta del juego y limpieza)
-- ---------------------------------------------------------------------
create index if not exists retos_pendientes_idx
  on public.retos (retado, vence)
  where estado = 'pendiente';

create index if not exists retos_limpieza_idx
  on public.retos (estado, vence);

-- ---------------------------------------------------------------------
-- 4) LIMPIEZA DE RETOS VENCIDOS (privado, definer, search_path vacia)
-- ---------------------------------------------------------------------
create or replace function privado.rs_limpiar_retos()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.retos
     set estado = 'caducado',
         respondido = now()
   where estado = 'pendiente'
     and vence < now();

  delete from public.retos
   where estado in ('caducado', 'rechazado', 'cancelado')
     and coalesce(respondido, creado) < now() - interval '24 hours';
end;
$$;

revoke execute on function privado.rs_limpiar_retos() from public, anon, authenticated;
grant execute on function privado.rs_limpiar_retos() to service_role;

-- VERIFICACION: falla si algo no quedo bien
do $$
begin
  if (select relrowsecurity from pg_class
       where oid = 'public.retos'::regclass) is not true then
    raise exception 'VERIFICACION: public.retos debe tener RLS activado';
  end if;
  if (select count(*) from pg_policies
       where schemaname = 'public' and tablename = 'retos') <> 3 then
    raise exception 'VERIFICACION: deben quedar las 3 politicas RLS de retos';
  end if;
  if not exists (select 1 from pg_constraint
       where conrelid = 'public.retos'::regclass
         and conname in ('retos_estado_check', 'retos_participantes_check', 'retos_codigo_check')
       having count(*) = 3) then
    raise exception 'VERIFICACION: faltan los CHECK de estado, codigo o participantes de retos';
  end if;
  if (select count(*) from pg_indexes
       where schemaname = 'public' and tablename = 'retos'
         and indexname in ('retos_pendientes_idx', 'retos_limpieza_idx')
       having count(*) = 2) <> 2 then
    raise exception 'VERIFICACION: faltan los indices de retos';
  end if;
  if (select prosecdef from pg_proc
       where proname = 'rs_limpiar_retos'
         and pronamespace = 'privado'::regnamespace) is not true then
    raise exception 'VERIFICACION: privado.rs_limpiar_retos debe ser SECURITY DEFINER';
  end if;
  if (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
       where proname = 'rs_limpiar_retos'
         and pronamespace = 'privado'::regnamespace) <> '' then
    raise exception 'VERIFICACION: la search_path de privado.rs_limpiar_retos debe quedar vacia';
  end if;
  if has_function_privilege('anon', 'privado.rs_limpiar_retos()', 'execute')
     or has_function_privilege('authenticated', 'privado.rs_limpiar_retos()', 'execute') then
    raise exception 'VERIFICACION: privado.rs_limpiar_retos no debe ser ejecutable por anon ni authenticated';
  end if;
end
$$;
