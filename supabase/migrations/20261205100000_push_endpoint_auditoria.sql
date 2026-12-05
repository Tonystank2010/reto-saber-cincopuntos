-- =====================================================================
-- M2 (plan del 5 de diciembre) - ENDURECIMIENTO PUSH + AUDITORIA
-- supabase/migrations/20261205100000_push_endpoint_auditoria.sql
--
-- (a) CHECK en public.push_suscripciones.endpoint: la direccion debe
--     empezar por https:// y su dominio debe ser un servicio Web Push
--     conocido (fcm.googleapis.com, updates.push.services.mozilla.com,
--     web.push.apple.com) o terminar en .notify.windows.com.
--     Se crea NOT VALID (no bloquea por filas viejas) y se valida
--     aparte, solo si ninguna fila existente incumple.
-- (b) Trigger de auditoria en public.perfiles: registra en
--     public.auditoria los cambios de rol, plan y baneo. La funcion del
--     trigger es SECURITY INVOKER (quien puede cambiar esos campos ya
--     puede insertar su propia fila de auditoria; no hay superficie
--     SECURITY DEFINER nueva).
--
-- Idempotente: seguro de reejecutar (drop if exists + create or replace).
-- NO aplica cambios en Supabase de produccion: la persona duena revisa
-- el archivo y la aplica.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0) PRECONDICIONES
-- ---------------------------------------------------------------------
do $$ begin
  if to_regclass('public.push_suscripciones') is null then
    raise exception 'Falta la tabla public.push_suscripciones (baseline 20261130130000).';
  end if;
  if to_regclass('public.auditoria') is null then
    raise exception 'Falta la tabla public.auditoria (baseline 20261130130000).';
  end if;
  if to_regclass('public.perfiles') is null then
    raise exception 'Falta la tabla public.perfiles (baseline 20261130130000).';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- (a) VALIDADOR DE ENDPOINT WEB PUSH
--     Funcion inmutable para reutilizar la misma regla en el CHECK y en
--     la validacion diferida. NULL devuelve false (un endpoint vacio no
--     es un endpoint valido).
-- ---------------------------------------------------------------------
create or replace function public.rs_endpoint_push_ok(p_endpoint text)
returns boolean
language sql
immutable
as $$
  select p_endpoint is not null
    and lower(p_endpoint) like 'https://%'
    and (
          lower(p_endpoint) ~ '^https://fcm\.googleapis\.com([/:?#]|$)'
       or lower(p_endpoint) ~ '^https://updates\.push\.services\.mozilla\.com([/:?#]|$)'
       or lower(p_endpoint) ~ '^https://web\.push\.apple\.com([/:?#]|$)'
       or lower(p_endpoint) ~ '^https://[^/:?#]+\.notify\.windows\.com([/:?#]|$)'
    );
$$;

revoke all on function public.rs_endpoint_push_ok(text) from public, anon, authenticated;

-- CHECK NOT VALID: aplica a filas nuevas/actualizadas sin escanear las viejas.
alter table public.push_suscripciones
  drop constraint if exists push_endpoint_https_ok;

alter table public.push_suscripciones
  add constraint push_endpoint_https_ok
  check (public.rs_endpoint_push_ok(endpoint))
  not valid;

-- Validacion aparte: solo si ninguna fila vieja incumple. Si hay filas
-- viejas invalidas se avisa y el CHECK queda NOT VALID (sigue protegiendo
-- las filas nuevas) para que la persona duena decida que hacer con ellas.
do $$
declare
  v_malas bigint;
begin
  select count(*) into v_malas
  from public.push_suscripciones
  where not public.rs_endpoint_push_ok(endpoint);

  if v_malas = 0 then
    alter table public.push_suscripciones
      validate constraint push_endpoint_https_ok;
    raise notice 'push_endpoint_https_ok validado: 0 filas existentes invalidas.';
  else
    raise warning
      'push_endpoint_https_ok: % fila(s) existente(s) incumplen el CHECK; queda NOT VALID hasta depurarlas.',
      v_malas;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- (b) AUDITORIA DE ROL / PLAN / BANEADO EN PERFILES
--     SECURITY INVOKER: el trigger corre con los permisos de quien hace
--     el UPDATE. Solo quien ya puede cambiar rol/plan/baneo (desarrollador
--     via rs_guardia_perfiles, service_role o postgres) llega a insertar,
--     y la politica auditoria_insert permite exactamente actor = auth.uid().
-- ---------------------------------------------------------------------
create or replace function public.rs_audita_perfiles()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_cambios text := '';
begin
  if old.rol is distinct from new.rol then
    v_cambios := v_cambios || format('rol: %s -> %s; ', old.rol, new.rol);
  end if;
  if old.plan is distinct from new.plan then
    v_cambios := v_cambios || format('plan: %s -> %s; ', old.plan, new.plan);
  end if;
  if old.baneado is distinct from new.baneado then
    v_cambios := v_cambios || format('baneado: %s -> %s; ', old.baneado, new.baneado);
  end if;

  if v_cambios <> '' then
    insert into public.auditoria (actor, accion, detalle)
    values (
      (select auth.uid()),
      'perfil_actualizado',
      'perfil ' || new.id::text || ': ' || left(trim(trailing ';' from v_cambios), 500)
    );
  end if;

  return null; -- trigger AFTER: el valor de retorno se ignora
end;
$$;

revoke all on function public.rs_audita_perfiles() from public, anon, authenticated;

drop trigger if exists rs_audita_perfiles_trg on public.perfiles;
create trigger rs_audita_perfiles_trg
  after update on public.perfiles
  for each row
  when (old.rol is distinct from new.rol
     or old.plan is distinct from new.plan
     or old.baneado is distinct from new.baneado)
  execute function public.rs_audita_perfiles();

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor, DESPUES de aplicar:
--
--   1. El CHECK existe y quedo validado (convalidated = t si no habia
--      filas viejas invalidas; si aparece una advertencia de filas
--      invalidas, queda en f y hay que depurarlas antes de validar):
--        select conname, convalidated from pg_constraint
--        where conrelid = 'public.push_suscripciones'::regclass
--          and conname = 'push_endpoint_https_ok';
--          -> 1 fila
--
--   2. Las dos funciones existen y NINGUNA es security definer:
--        select n.nspname, p.proname, p.prosecdef from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--        where (n.nspname, p.proname) in
--              (('public','rs_endpoint_push_ok'), ('public','rs_audita_perfiles'));
--          -> 2 filas, prosecdef = f en ambas
--
--   3. El trigger existe sobre perfiles:
--        select tgname from pg_trigger
--        where tgrelid = 'public.perfiles'::regclass
--          and tgname = 'rs_audita_perfiles_trg' and not tgisinternal;
--          -> 1 fila
--
--   4. anon no puede ejecutar ninguna de las dos funciones:
--        select has_function_privilege('anon', 'public.rs_endpoint_push_ok(text)', 'EXECUTE');  -> f
--        select has_function_privilege('anon', 'public.rs_audita_perfiles()', 'EXECUTE');       -> f
--
--   5. Prueba funcional con rollback (endpoint rechazado + auditoria):
--        begin;
--          insert into auth.users (id, email, encrypted_password, email_confirmed_at,
--            created_at, updated_at, raw_user_meta_data)
--          values ('20000000-0000-4000-8000-000000000a01', 'm2-a@rs-test.local',
--            'x', now(), now(), now(), jsonb_build_object('nombre','M2 A'));
--          -- endpoint de dominio ajeno -> ERROR 23514 (check_violation):
--          set local role authenticated;
--          select set_config('request.jwt.claims',
--            json_build_object('sub','20000000-0000-4000-8000-000000000a01','role','authenticated')::text, true);
--          insert into public.push_suscripciones (usuario, endpoint, claves)
--          values ('20000000-0000-4000-8000-000000000a01', 'https://malicioso.ejemplo/empujar', '{}');
--          rollback; begin;
--          -- endpoint legitimo de FCM -> aceptado:
--          insert into public.push_suscripciones (usuario, endpoint, claves)
--          values ('20000000-0000-4000-8000-000000000a01', 'https://fcm.googleapis.com/fcm/send/prueba', '{}');
--          rollback; begin;
--          -- cambiar baneado deja fila en auditoria:
--          update public.perfiles set baneado = true where id = '20000000-0000-4000-8000-000000000a01';
--          select detalle from public.auditoria where accion = 'perfil_actualizado' order by id desc limit 1;
--            -> texto con «baneado: false -> true»
--        rollback;
--
--   6. Prueba pgTAP automatizada: supabase/tests/push_endpoint_auditoria.sql
--      (SOLO contra Supabase local o instancia desechable; NUNCA produccion:
--        psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/push_endpoint_auditoria.sql
--      Requiere haber aplicado antes esta migracion.
--      Resultado esperado: 12 pruebas, todas ok.)
-- =====================================================================

-- =====================================================================
-- FIN — las migraciones las aplica la persona duena, nunca un agente.
-- =====================================================================
