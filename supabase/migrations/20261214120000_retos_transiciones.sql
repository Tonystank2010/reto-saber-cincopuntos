-- =====================================================================
-- 14 de diciembre de 2026 - CORRECTIVA DEL ISSUE #317:
-- ENDURECER LAS TRANSICIONES Y CAMPOS EDITABLES DE `retos`
--
-- Problema (revision posterior al merge de M15, issue #317): la
-- politica RLS de UPDATE de la 20261214100000 dejaba que CUALQUIER
-- participante actualizara TODOS los campos de su reto (retador,
-- retado, codigo, estado, vencimiento) y la politica de INSERT no
-- exigia que el estado inicial fuera 'pendiente' ni un vencimiento
-- razonable.
--
-- Que cambia aqui (solo autorizacion y validacion en base; el cliente
-- del juego no se toca):
--   1. INSERT (retador): ademas de exigir retador = (select auth.uid())
--      y retado <> retador, ahora exige estado = 'pendiente',
--      respondido nulo y un vencimiento realista (entre ahora y 5
--      minutos: el diseno usa 60 segundos). No se puede insertar un
--      reto ya aceptado, respondido o con vencimiento arbitrario.
--   2. UPDATE: la politica antigua de "participantes" se reemplaza por
--      UNA SOLA politica para el retado: solo puede responder (aceptar
--      o rechazar) un reto 'pendiente' dirigido a el y ANTES del
--      vencimiento. El retador no tiene politica de UPDATE: no puede
--      cambiar nada ni autoaceptar.
--   3. Trigger BEFORE UPDATE `privado.rs_retos_proteger()` (SECURITY
--      DEFINER, search_path vacia): la RLS con WITH CHECK solo ve la
--      fila nueva, asi que la inmutabilidad de retador/retado/codigo/
--      creado/vence y la validez de la transicion se exigen en el
--      trigger comparando OLD y NEW. Excepciones:
--        - La limpieza interna (rs_limpiar_retos, llamada con
--          service_role, sin claims) puede pasar 'pendiente' ->
--          'caducado': se detecta con auth.uid() nulo.
--        - Ningun otro cambio pasa: transiciones no permitidas o
--          campos inmutables modificados levantan excepcion.
--   4. El chequeo de indices del bloque VERIFICACION se reescribe sin
--      el truco de HAVING (que dependia de como Postgres evalua el
--      agregado): aqui un conteo simple < 2 levanta excepcion si falta
--      cualquiera de los dos indices; la pgTAP lo evidencia.
--
-- Sin politica de DELETE (igual que antes): la limpieza corre por
-- dentro de privado.rs_limpiar_retos().
--
-- PASOS PREVIOS (persona duena):
--   1. Backup (Database > Backups).
--   2. Ejecutar este archivo en el SQL Editor (despues de la
--      20261214100000).
--   3. Correr la pgTAP supabase/tests/retos.sql SOLO en Postgres local
--      o instancia desechable (nunca en produccion).
-- Idempotente: se puede ejecutar varias veces.
-- Prohibido ejecutar SQL remoto desde los agentes: lo aplica la duena.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.retos') is null then
    raise exception 'PRECONDICION: no existe public.retos; aplicar antes 20261214100000_retos.sql.';
  end if;
  if not exists (select 1 from pg_namespace where nspname = 'privado') then
    raise exception 'PRECONDICION: no existe el esquema privado; aplicar antes 20261130134000_endurecer_helpers.sql.';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1) POLITICA DE INSERT EXIGENTE (reemplaza la de M15)
-- ---------------------------------------------------------------------
drop policy if exists retos_crear_retador on public.retos;

create policy retos_crear_retador on public.retos
  for insert to authenticated
  with check (
    retador = (select auth.uid())
    and retado <> (select auth.uid())
    and estado = 'pendiente'
    and respondido is null
    and vence > now()
    and vence <= now() + interval '5 minutes'
  );

-- ---------------------------------------------------------------------
-- 2) POLITICA DE UPDATE SOLO PARA EL RETADO (reemplaza la de M15)
-- ---------------------------------------------------------------------
drop policy if exists retos_responder_participantes on public.retos;

drop policy if exists retos_responder_retado on public.retos;

create policy retos_responder_retado on public.retos
  for update to authenticated
  using (
    retado = (select auth.uid())
    and estado = 'pendiente'
    and vence > now()
  )
  with check (
    retado = (select auth.uid())
    and estado in ('aceptado', 'rechazado')
    and respondido is not null
  );

-- El retador queda sin politica de UPDATE: no puede cambiar
-- participantes, codigo, fechas ni aceptar/rechazar su propio reto.
-- Sin politica de DELETE y sin politicas para anon (igual que M15).
-- La politica de SELECT de participantes de M15 se queda igual.

-- ---------------------------------------------------------------------
-- 3) TRIGGER QUE PROTEGE LOS CAMPOS INMUTABLES Y LAS TRANSICIONES
--    (la RLS no puede comparar OLD con NEW; el trigger si)
-- ---------------------------------------------------------------------
create or replace function privado.rs_retos_proteger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  -- Identidad del llamador, leida como la lee auth.uid() pero de forma
  -- defensiva: si los claims estan vacios o malformados (limpieza
  -- interna con service_role, llamadas de mantenimiento) se trata como
  -- nulo en vez de romper la limpieza de retos vencidos.
  v_uid := nullif(current_setting('request.jwt.claim.sub', true), '');
  if v_uid is null then
    begin
      v_uid := (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
    exception when others then
      v_uid := null;
    end;
  end if;

  if v_uid is null then
    -- Llamada interna sin sesion de estudiante (la limpieza de
    -- privado.rs_limpiar_retos con service_role): solo se permite
    -- marcar un pendiente como caducado.
    if old.estado = 'pendiente' and new.estado = 'caducado' then
      return new;
    end if;
    raise exception 'actualizacion interna no permitida por este camino';
  end if;

  if new.retador is distinct from old.retador
     or new.retado is distinct from old.retado
     or new.codigo is distinct from old.codigo
     or new.creado is distinct from old.creado
     or new.vence is distinct from old.vence then
    raise exception 'solo se puede cambiar el estado y la fecha de respuesta de un reto';
  end if;

  if old.estado <> 'pendiente'
     or new.estado not in ('aceptado', 'rechazado') then
    raise exception 'transicion de estado no permitida';
  end if;

  if new.respondido is null or new.respondido > now() then
    raise exception 'la respuesta debe registrarse con fecha valida';
  end if;

  return new;
end;
$$;

revoke all on function privado.rs_retos_proteger() from public, anon, authenticated;

drop trigger if exists retos_proteger_update on public.retos;
create trigger retos_proteger_update
  before update on public.retos
  for each row execute function privado.rs_retos_proteger();

-- ---------------------------------------------------------------------
-- VERIFICACION: falla si algo no quedo bien
-- ---------------------------------------------------------------------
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
  if (select count(*) from pg_policies
       where schemaname = 'public' and tablename = 'retos'
         and cmd = 'UPDATE'
         and policyname = 'retos_responder_retado') <> 1 then
    raise exception 'VERIFICACION: la unica politica de UPDATE debe ser retos_responder_retado';
  end if;
  if (select count(*) from pg_policies
       where schemaname = 'public' and tablename = 'retos'
         and cmd = 'INSERT'
         and coalesce(with_check, '') like '%estado = ''pendiente''%') <> 1 then
    raise exception 'VERIFICACION: la politica de INSERT debe exigir estado pendiente';
  end if;
  -- Chequeo de indices sin el truco de HAVING: si falta cualquiera de
  -- los dos indices, el conteo baja y esto levanta excepcion.
  if (select count(*) from pg_indexes
       where schemaname = 'public' and tablename = 'retos'
         and indexname in ('retos_pendientes_idx', 'retos_limpieza_idx')) < 2 then
    raise exception 'VERIFICACION: faltan los indices de retos';
  end if;
  if not exists (select 1 from pg_trigger
       where tgrelid = 'public.retos'::regclass
         and tgname = 'retos_proteger_update'
         and not tgisinternal) then
    raise exception 'VERIFICACION: falta el trigger retos_proteger_update';
  end if;
  if (select prosecdef from pg_proc
       where proname = 'rs_retos_proteger'
         and pronamespace = 'privado'::regnamespace) is not true then
    raise exception 'VERIFICACION: privado.rs_retos_proteger debe ser SECURITY DEFINER';
  end if;
  if (select coalesce((select replace(substring(c from '^search_path=(.*)$'), '"', '') from unnest(proconfig) c where c like 'search_path=%'), '') from pg_proc
       where proname = 'rs_retos_proteger'
         and pronamespace = 'privado'::regnamespace) <> '' then
    raise exception 'VERIFICACION: la search_path de privado.rs_retos_proteger debe quedar vacia';
  end if;
end
$$;
