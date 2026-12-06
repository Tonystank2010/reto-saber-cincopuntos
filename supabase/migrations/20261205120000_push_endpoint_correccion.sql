-- =====================================================================
-- M2b (5 de diciembre de 2026) - CORRECCION DE 20261205100000_push_endpoint_auditoria.sql
-- supabase/migrations/20261205120000_push_endpoint_correccion.sql
--
-- POR QUE: la migracion 20261205100000 (PR 182) pone en el CHECK la funcion
-- public.rs_endpoint_push_ok() y le quita EXECUTE a authenticated. Postgres
-- exige EXECUTE al evaluar un CHECK, asi que cualquier estudiante que active
-- los avisos recibe «permission denied for function rs_endpoint_push_ok» y su
-- suscripcion no se guarda (probado en un Postgres 16 local). Ademas su
-- trigger de auditoria es SECURITY INVOKER: si la RLS de auditoria rechaza la
-- fila, tambien se cae el cambio de rol o el baneo.
-- Esta migracion retira esos objetos (si existen) y deja la version corregida.
-- Sirve tanto si 20261205100000 ya se aplico como si no.
--
-- Que hace:
--   (a) CHECK en public.push_suscripciones.endpoint: la direccion debe
--       empezar por https:// y su dominio debe ser un servicio de push
--       conocido:
--         fcm.googleapis.com                  (Chrome, Edge, Android)
--         updates.push.services.mozilla.com   (Firefox)
--         web.push.apple.com                  (Safari, iPhone)
--         *.notify.windows.com                (Windows)
--       Asi nadie puede guardar una direccion propia para que la funcion
--       enviar-push le haga peticiones (SSRF). El CHECK se crea NOT VALID
--       (no revisa las filas viejas ni bloquea la tabla) y se valida aparte
--       solo si ninguna fila vieja lo incumple.
--   (b) Trigger que registra en public.auditoria los cambios de rol, plan y
--       baneo en public.perfiles: quien lo hizo (actor), que perfil y el
--       valor anterior y el nuevo. Sin correos ni nombres.
--
-- Diseno de seguridad:
--   * La funcion del trigger vive en el esquema privado (PostgREST no lo
--     expone) y es SECURITY DEFINER para poder escribir en auditoria aunque
--     el cambio lo haga service_role o postgres (sin auth.uid()). No es
--     invocable por RPC: devuelve trigger y se revoca EXECUTE a todos.
--   * search_path vacio: todo va calificado con su esquema.
--   * Idempotente: se puede correr varias veces sin error.
--
-- NO APLICAR SIN AUTORIZACION: la duena revisa, hace backup y aplica.
-- Orden: despues de 20261205100000 (o en su lugar si aun no se aplico).
-- Prueba: supabase/tests/push_endpoint_auditoria.sql (solo en local).
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES (fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.push_suscripciones') is null then
    raise exception 'PRECONDICION: no existe public.push_suscripciones (migracion 20261130131000).';
  end if;
  if to_regclass('public.perfiles') is null or to_regclass('public.auditoria') is null then
    raise exception 'PRECONDICION: faltan public.perfiles o public.auditoria (baseline 20261130130000).';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'perfiles' and column_name = 'plan') then
    raise exception 'PRECONDICION: public.perfiles no tiene la columna plan.';
  end if;
  if to_regnamespace('privado') is null then
    raise exception 'PRECONDICION: no existe el esquema privado (migracion 20261130134000).';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- (0) RETIRAR LA VERSION DE 20261205100000 (si se aplico)
-- ---------------------------------------------------------------------
alter table public.push_suscripciones drop constraint if exists push_endpoint_https_ok;
drop function if exists public.rs_endpoint_push_ok(text);
drop trigger if exists rs_audita_perfiles_trg on public.perfiles;
drop function if exists public.rs_audita_perfiles();

-- ---------------------------------------------------------------------
-- (a) CHECK DEL ENDPOINT DE PUSH
-- ---------------------------------------------------------------------
alter table public.push_suscripciones
  drop constraint if exists push_endpoint_servicio_conocido;

alter table public.push_suscripciones
  add constraint push_endpoint_servicio_conocido
  check (
    char_length(endpoint) <= 2048
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.notify\.windows\.com)/'
  ) not valid;

-- Validacion aparte: solo si ninguna fila vieja incumple la regla. Si hay
-- filas viejas que no cumplen, se avisa (sin mostrar direcciones) y el
-- CHECK sigue protegiendo las filas nuevas; la duena decide si las borra
-- y vuelve a correr este bloque.
do $$
declare
  malas bigint;
begin
  select count(*) into malas
  from public.push_suscripciones
  where not (
    char_length(endpoint) <= 2048
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.notify\.windows\.com)/'
  );
  if malas = 0 then
    alter table public.push_suscripciones validate constraint push_endpoint_servicio_conocido;
  else
    raise notice 'push_endpoint_servicio_conocido queda NOT VALID: % suscripcion(es) vieja(s) no cumplen. Revisarlas antes de validar.', malas;
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- (b) AUDITORIA DE CAMBIOS DE ROL, PLAN Y BANEO
-- ---------------------------------------------------------------------
create or replace function privado.rs_auditar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cambios text[] := '{}';
begin
  if new.rol is distinct from old.rol then
    cambios := cambios || format('rol: %s -> %s', coalesce(old.rol, '(vacio)'), coalesce(new.rol, '(vacio)'));
  end if;
  if new.plan is distinct from old.plan then
    cambios := cambios || format('plan: %s -> %s', coalesce(old.plan, '(vacio)'), coalesce(new.plan, '(vacio)'));
  end if;
  if new.baneado is distinct from old.baneado then
    cambios := cambios || format('baneado: %s -> %s', coalesce(old.baneado::text, '(vacio)'), coalesce(new.baneado::text, '(vacio)'));
  end if;

  if cardinality(cambios) > 0 then
    insert into public.auditoria (actor, accion, detalle)
    values (
      (select auth.uid()),
      'perfil_cambio',
      format('perfil %s; %s', new.id, array_to_string(cambios, '; '))
    );
  end if;
  return null;  -- AFTER: el valor de retorno se ignora
end;
$$;

revoke all on function privado.rs_auditar_perfil() from public, anon, authenticated;

drop trigger if exists rs_auditar_perfil_trg on public.perfiles;
create trigger rs_auditar_perfil_trg
  after update of rol, plan, baneado on public.perfiles
  for each row
  when (old.rol is distinct from new.rol
        or old.plan is distinct from new.plan
        or old.baneado is distinct from new.baneado)
  execute function privado.rs_auditar_perfil();

-- ---------------------------------------------------------------------
-- VERIFICACION (solo lectura; correr despues de aplicar)
-- ---------------------------------------------------------------------
-- 1. El CHECK existe y si quedo validado (convalidated = true):
--    select conname, convalidated
--    from pg_constraint
--    where conrelid = 'public.push_suscripciones'::regclass
--      and conname = 'push_endpoint_servicio_conocido';
--
-- 2. Ninguna suscripcion actual incumple la regla (debe dar 0):
--    select count(*) from public.push_suscripciones
--    where endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.notify\.windows\.com)/';
--
-- 3. El trigger existe y esta activo (tgenabled = 'O'):
--    select tgname, tgenabled from pg_trigger
--    where tgrelid = 'public.perfiles'::regclass and tgname = 'rs_auditar_perfil_trg';
--
-- 4b. No quedan los objetos de 20261205100000 (debe dar 0 filas):
--    select 'constraint' from pg_constraint where conname = 'push_endpoint_https_ok'
--    union all select 'funcion' from pg_proc where proname in ('rs_endpoint_push_ok', 'rs_audita_perfiles');
--
-- 4. La funcion no se puede ejecutar por RPC (las tres en false):
--    select has_function_privilege('anon', 'privado.rs_auditar_perfil()', 'EXECUTE') as anon,
--           has_function_privilege('authenticated', 'privado.rs_auditar_perfil()', 'EXECUTE') as autenticado,
--           has_function_privilege('public', 'privado.rs_auditar_perfil()', 'EXECUTE') as publico;
--
-- 5. Ultimos cambios registrados (sin correos):
--    select creado, accion, detalle from public.auditoria
--    where accion = 'perfil_cambio' order by creado desc limit 10;
