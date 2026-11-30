-- =====================================================================
-- M5 (plan de agentes) - RENDIMIENTO DE RLS
-- Tres cambios sobre las politicas y tablas existentes (misma semantica):
--   1. auth.uid() -> (select auth.uid()): el linter lo pide
--      (auth_rls_initplan). Con el select envuelto, Postgres evalua el
--      uid UNA vez por consulta (initplan) en lugar de una vez por fila.
--   2. Unificacion de politicas permisivas duplicadas
--      (multiple_permissive_policies): perfiles update (3->1) y delete
--      (2->1); progreso select (3->1), insert (2->1), update (2->1) y
--      delete (2->1). Una politica por accion con "or". La admin_all de
--      progreso se disuelve dentro de las 4 acciones (mismo poder).
--   3. Indices para las 5 claves foraneas sin indice
--      (unindexed_foreign_keys): auditoria.actor, duelos.anfitrion,
--      duelos.rival, push_suscripciones.usuario, tareas.profesor.
--
-- Refuerzo deliberado (mas estricto que antes, no menos): el with check
-- del update de perfiles unificado exige ademas no estar baneado (antes
-- la via profesor no lo exigia en el with check).
--
-- PASO MANUAL PREVIO: backup (Database > Backups, H3 del plan).
-- Correr supabase/tests/rls.sql (T3) antes y despues de aplicar.
-- Requiere M4 (20261130134000_endurecer_helpers.sql): las politicas
-- usan privado.*. Idempotente: se puede re-ejecutar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) INDICES DE CLAVES FORANEAS (5)
-- ---------------------------------------------------------------------
create index if not exists auditoria_actor_idx on public.auditoria (actor);
create index if not exists duelos_anfitrion_idx on public.duelos (anfitrion);
create index if not exists duelos_rival_idx on public.duelos (rival);
create index if not exists push_suscripciones_usuario_idx on public.push_suscripciones (usuario);
create index if not exists tareas_profesor_idx on public.tareas (profesor);

-- ---------------------------------------------------------------------
-- 2) PERFILES: select, insert, update y delete (una politica por accion)
--    (perfiles_insert_admin no llama auth.uid() directo: no se toca)
-- ---------------------------------------------------------------------
drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles
  for select to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (
      id = (select auth.uid())
      or privado.rs_es_admin()
      or (privado.rs_mi_rol() = 'profesor' and rol = 'estudiante' and grado = privado.rs_mi_grado())
    )
  );

drop policy if exists perfiles_update_propio on public.perfiles;
drop policy if exists perfiles_update_profesor on public.perfiles;
drop policy if exists perfiles_update_admin on public.perfiles;
create policy perfiles_update on public.perfiles
  for update to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (
      id = (select auth.uid())
      or (privado.rs_mi_rol() = 'profesor' and rol = 'estudiante' and grado = privado.rs_mi_grado())
      or privado.rs_es_admin()
    )
  )
  with check (
    not privado.rs_baneado((select auth.uid()))
    and (
      id = (select auth.uid())
      or (privado.rs_mi_rol() = 'profesor' and rol = 'estudiante' and grado = privado.rs_mi_grado())
      or privado.rs_es_admin()
    )
  );

drop policy if exists perfiles_delete_propio on public.perfiles;
drop policy if exists perfiles_delete_admin on public.perfiles;
create policy perfiles_delete on public.perfiles
  for delete to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (id = (select auth.uid()) or privado.rs_es_admin())
  );

-- ---------------------------------------------------------------------
-- 3) PROGRESO: select, insert, update y delete (una politica por accion;
--    progreso_admin_all se disuelve en las cuatro)
-- ---------------------------------------------------------------------
drop policy if exists progreso_select on public.progreso;
drop policy if exists progreso_profesor_select on public.progreso;
drop policy if exists progreso_admin_all on public.progreso;
create policy progreso_select on public.progreso
  for select to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (
      user_id = (select auth.uid())
      or privado.rs_es_admin()
      or (privado.rs_mi_rol() = 'profesor' and exists (
        select 1 from public.perfiles p
        where p.id = progreso.user_id
          and p.rol = 'estudiante'
          and p.grado = privado.rs_mi_grado()
      ))
    )
  );

drop policy if exists progreso_insert on public.progreso;
create policy progreso_insert on public.progreso
  for insert to authenticated
  with check (
    not privado.rs_baneado((select auth.uid()))
    and (user_id = (select auth.uid()) or privado.rs_es_admin())
  );

drop policy if exists progreso_update on public.progreso;
create policy progreso_update on public.progreso
  for update to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (user_id = (select auth.uid()) or privado.rs_es_admin())
  )
  with check (
    not privado.rs_baneado((select auth.uid()))
    and (user_id = (select auth.uid()) or privado.rs_es_admin())
  );

drop policy if exists progreso_delete_propio on public.progreso;
create policy progreso_delete on public.progreso
  for delete to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (user_id = (select auth.uid()) or privado.rs_es_admin())
  );

-- ---------------------------------------------------------------------
-- 4) TAREAS: mismas 3 politicas, con auth.uid() como initplan
-- ---------------------------------------------------------------------
drop policy if exists tareas_select on public.tareas;
create policy tareas_select on public.tareas
  for select to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (
      privado.rs_es_admin()
      or (privado.rs_mi_rol() = 'profesor' and grado = privado.rs_mi_grado())
      or (privado.rs_mi_rol() = 'estudiante' and grado = privado.rs_mi_grado())
    )
  );

drop policy if exists tareas_insert_profesor on public.tareas;
create policy tareas_insert_profesor on public.tareas
  for insert to authenticated
  with check (
    not privado.rs_baneado((select auth.uid()))
    and (
      privado.rs_es_admin()
      or (privado.rs_mi_rol() = 'profesor' and grado = privado.rs_mi_grado())
    )
  );

drop policy if exists tareas_delete_propio on public.tareas;
create policy tareas_delete_propio on public.tareas
  for delete to authenticated
  using (
    not privado.rs_baneado((select auth.uid()))
    and (profesor = (select auth.uid()) or privado.rs_es_admin())
  );

-- ---------------------------------------------------------------------
-- 5) AUDITORIA, PUSH Y DUELOS: mismas politicas, con initplan
-- ---------------------------------------------------------------------
drop policy if exists auditoria_insert on public.auditoria;
create policy auditoria_insert on public.auditoria
  for insert to authenticated
  with check (actor = (select auth.uid()) and not privado.rs_baneado((select auth.uid())));

drop policy if exists push_select_propio on public.push_suscripciones;
create policy push_select_propio on public.push_suscripciones
  for select to authenticated
  using (usuario = (select auth.uid()) and not privado.rs_baneado((select auth.uid())));

drop policy if exists push_insert_propio on public.push_suscripciones;
create policy push_insert_propio on public.push_suscripciones
  for insert to authenticated
  with check (usuario = (select auth.uid()) and not privado.rs_baneado((select auth.uid())));

drop policy if exists push_delete_propio on public.push_suscripciones;
create policy push_delete_propio on public.push_suscripciones
  for delete to authenticated
  using (usuario = (select auth.uid()));

drop policy if exists duelos_participantes on public.duelos;
create policy duelos_participantes on public.duelos
  for all to authenticated
  using ((select auth.uid()) = anfitrion or (select auth.uid()) = rival)
  with check ((select auth.uid()) = anfitrion or (select auth.uid()) = rival);

-- (auditoria_select_admin y perfiles_insert_admin no cambian: no llaman
--  auth.uid() directo ni comparten accion con otra politica)

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor:
--
--   1. Indices creados (5):
--        select indexname from pg_indexes where schemaname='public'
--         and indexname in ('auditoria_actor_idx','duelos_anfitrion_idx',
--          'duelos_rival_idx','push_suscripciones_usuario_idx',
--          'tareas_profesor_idx');
--          -> 5 filas
--
--   2. Politicas finales (17: 4 perfiles + 4 progreso + 3 tareas +
--      2 auditoria + 3 push + 1 duelos), una permissiva por accion:
--        select tablename, policyname, cmd from pg_policies
--         where schemaname='public' order by 1, cmd, 2;
--
--   3. Linter de Supabase (Database > Lints): sin auth_rls_initplan,
--      sin multiple_permissive_policies y sin unindexed_foreign_keys.
--
--   4. Comportamiento identico: correr supabase/tests/rls.sql (T3)
--      y verificar las 13 pruebas ok ANTES y DESPUES de aplicar.
-- =====================================================================
