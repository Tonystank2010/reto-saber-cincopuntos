-- =====================================================================
-- M1 (plan de agentes) - BASE DE PRODUCCION VERSIONADA
-- Reproduce el estado actual de la base de produccion de Supabase,
-- reconstruido desde supabase/schema.sql:
--   - Secciones 1 a 14 (tablas, cupo, perfil automatico, helpers,
--     RLS perfiles/progreso, guardian de columnas, derecho al olvido,
--     limpieza unica v62, tareas, auditoria, guardian de puntos,
--     push_suscripciones, duelos).
--   - Columna plan con default y check (parte aplicada de las
--     secciones 17 y 19, v83).
--
-- NO incluye (pendiente en produccion, fases M2 y M3 del plan):
--   liga_publica, pg_cron/pg_net + rs_push_racha + job rs-racha-diaria
--   (seccion 15), rs_purgar + job rs-purga (seccion 16),
--   rs_mi_plan + rs_tope_desarrollador (seccion 17), migracion v84.
--
-- Idempotente y segura para base vacia. NUNCA ejecutar contra produccion
-- sin backup previo y revision humana (regla 1 del plan).
-- =====================================================================

-- 1) TABLAS
-- ---------------------------------------------------------------------
create table if not exists public.perfiles (
  id       uuid primary key references auth.users (id) on delete cascade,
  email    text,
  nombre   text,
  rol      text    not null default 'estudiante'
           check (rol in ('estudiante','profesor')),
  grado    text,
  baneado  boolean not null default false,
  puntos   bigint  not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.progreso (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  datos      jsonb,
  updated_at timestamptz not null default now()
);
-- ---------------------------------------------------------------------
-- 1b) COLUMNA PLAN (parte ya aplicada de las secciones 17 y 19, v83)
--     En produccion la columna existe con default 'basico' y la
--     restriccion perfiles_plan_check. El check inline de este ALTER se
--     llama igual en Postgres, asi que una base vacia queda identica.
--     El drop/add de perfiles_rol_check de las secciones 18/19 solo hace
--     falta en bases creadas antes de v83: aqui la tabla de la seccion 1
--     ya nace con el check correcto (estudiante|profesor).
-- ---------------------------------------------------------------------
alter table public.perfiles
  add column if not exists plan
  text not null default 'basico'
  check (plan in ('basico','educativo','pro','premium','desarrollador'));


-- ---------------------------------------------------------------------
-- 2) CUPO MAXIMO DE USUARIOS (protege el plan Free)
--    Trigger BEFORE INSERT sobre auth.users: cuenta los registrados y
--    bloquea el alta con un error claro si ya hay 50.
-- ---------------------------------------------------------------------
create or replace function public.rs_cupo_usuarios()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  total int;
  limite constant int := 50;  -- cambia aqui el numero de cupos si quieres
begin
  select count(*) into total from auth.users;
  if total >= limite then
    raise exception 'CUPO LLENO: se alcanzo el maximo de % usuarios registrados. No se pueden crear mas cuentas por ahora.', limite
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  before insert on auth.users
  for each row execute function public.rs_cupo_usuarios();

-- ---------------------------------------------------------------------
-- 3) PERFIL AUTOMATICO AL REGISTRARSE
--    Toma nombre/grado de los metadatos del registro si existen
--    (signup con options: { data: { nombre, grado } }).
--    v78: el rol SIEMPRE arranca como 'estudiante'. La API de registro es
--    publica: confiar en los metadatos permitia auto-promoverse a profesor
--    con data: { rol: 'admin' }. Los planes los otorga el dueno del proyecto
--    despues del registro (update ... set plan = ... desde la base de datos).
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, email, nombre, rol, grado)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    'estudiante',
    nullif(new.raw_user_meta_data->>'grado', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_perfil on auth.users;
create trigger on_auth_user_created_perfil
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4) FUNCIONES HELPER (SECURITY DEFINER: leen perfiles sin recursion RLS)
-- ---------------------------------------------------------------------
create or replace function public.rs_baneado(p_uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select baneado from public.perfiles where id = p_uid), false);
$$;

create or replace function public.rs_mi_rol()
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce((select rol from public.perfiles where id = auth.uid()), 'estudiante');
$$;

create or replace function public.rs_mi_grado()
returns text
language sql stable security definer set search_path = public
as $$
  select (select grado from public.perfiles where id = auth.uid());
$$;

-- el usuario actual tiene acceso total: plan desarrollador con el correo
-- autorizado (v83), sin baneo. Diferencia consciente con schema.sql (regla 3
-- del plan y revision de supervision): el correo NO va escrito en el SQL; se
-- lee del Vault (rs_correo_autorizado, alta manual). Fallo seguro: sin el
-- secreto, nadie administra (devuelve false para todos).
create or replace function public.rs_es_admin()
returns boolean
language plpgsql stable security definer set search_path = public, vault
as $$
declare
  v_correo text;
begin
  select lower(decrypted_secret) into v_correo
    from vault.decrypted_secrets
   where name = 'rs_correo_autorizado'
   limit 1;
  if v_correo is null or v_correo = '' then
    return false;
  end if;
  return not public.rs_baneado(auth.uid())
    and (select plan from public.perfiles where id = auth.uid()) = 'desarrollador'
    and exists (
      select 1 from auth.users u
      where u.id = auth.uid() and lower(u.email) = v_correo
    );
end;
$$;

-- el usuario actual es profesor activo del grado indicado
create or replace function public.rs_profesor_de(p_grado text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select not public.rs_baneado(auth.uid())
         and public.rs_mi_rol() = 'profesor'
         and public.rs_mi_grado() = p_grado;
$$;

-- ---------------------------------------------------------------------
-- 5) ROW LEVEL SECURITY — public.perfiles
-- ---------------------------------------------------------------------
alter table public.perfiles enable row level security;
alter table public.progreso enable row level security;

drop policy if exists perfiles_select on public.perfiles;
drop policy if exists perfiles_update_propio on public.perfiles;
drop policy if exists perfiles_update_profesor on public.perfiles;
drop policy if exists perfiles_insert_admin on public.perfiles;
drop policy if exists perfiles_delete_admin on public.perfiles;

-- LEER: cada quien su perfil; profesor ve su grado (solo estudiantes);
-- desarrollador ve todo. Un baneado no puede leer (ni el propio: queda fuera).
create policy perfiles_select on public.perfiles
  for select to authenticated
  using (
    not public.rs_baneado(auth.uid())
    and (
      id = auth.uid()
      or public.rs_es_admin()
      or (public.rs_mi_rol() = 'profesor' and rol = 'estudiante' and grado = public.rs_mi_grado())
    )
  );

-- ACTUALIZAR (estudiante): solo su propia fila y solo columnas permitidas.
-- La proteccion de columnas se refuerza con GRANT y con el trigger guardian.
create policy perfiles_update_propio on public.perfiles
  for update to authenticated
  using (id = auth.uid() and not public.rs_baneado(auth.uid()))
  with check (id = auth.uid() and not public.rs_baneado(auth.uid()));

-- ACTUALIZAR (profesor): unicamente estudiantes de SU mismo grado.
create policy perfiles_update_profesor on public.perfiles
  for update to authenticated
  using (
    not public.rs_baneado(auth.uid())
    and public.rs_mi_rol() = 'profesor'
    and rol = 'estudiante'
    and grado = public.rs_mi_grado()
  )
  with check (
    public.rs_mi_rol() = 'profesor'
    and rol = 'estudiante'
    and grado = public.rs_mi_grado()
  );

-- ACTUALIZAR (desarrollador): todo.
create policy perfiles_update_admin on public.perfiles
  for update to authenticated
  using (public.rs_es_admin())
  with check (public.rs_es_admin());

-- INSERT: solo desarrollador crea/edita perfiles a mano (los demas nacen del trigger).
create policy perfiles_insert_admin on public.perfiles
  for insert to authenticated with check (public.rs_es_admin());

-- DELETE: solo desarrollador.
create policy perfiles_delete_admin on public.perfiles
  for delete to authenticated using (public.rs_es_admin());

-- ---------------------------------------------------------------------
-- 6) ROW LEVEL SECURITY — public.progreso
-- ---------------------------------------------------------------------
drop policy if exists progreso_select on public.progreso;
drop policy if exists progreso_update on public.progreso;
drop policy if exists progreso_insert on public.progreso;
drop policy if exists progreso_profesor_select on public.progreso;
drop policy if exists progreso_admin_all on public.progreso;

-- El estudiante lee y escribe SOLO su progreso (aqui vive su avance y sus
-- puntos); prohibido si esta baneado.
create policy progreso_select on public.progreso
  for select to authenticated
  using (user_id = auth.uid() and not public.rs_baneado(auth.uid()));

create policy progreso_insert on public.progreso
  for insert to authenticated
  with check (user_id = auth.uid() and not public.rs_baneado(auth.uid()));

create policy progreso_update on public.progreso
  for update to authenticated
  using (user_id = auth.uid() and not public.rs_baneado(auth.uid()))
  with check (user_id = auth.uid() and not public.rs_baneado(auth.uid()));

-- El profesor consulta el progreso de los estudiantes de su grado (panel).
create policy progreso_profesor_select on public.progreso
  for select to authenticated
  using (
    not public.rs_baneado(auth.uid())
    and public.rs_mi_rol() = 'profesor'
    and exists (
      select 1 from public.perfiles p
      where p.id = progreso.user_id
        and p.rol = 'estudiante'
        and p.grado = public.rs_mi_grado()
    )
  );

-- Admin: control total.
create policy progreso_admin_all on public.progreso
  for all to authenticated
  using (public.rs_es_admin())
  with check (public.rs_es_admin());

-- ---------------------------------------------------------------------
-- 7) GUARDIAN DE COLUMNAS (trigger BEFORE UPDATE en perfiles)
--    Refuerza lo que las politicas no pueden expresar por columna:
--      - Nadie se auto-asigna rol, grado o baneado (ni quitarse el baneo).
--      - El estudiante solo puede cambiar nombre y puntos.
--      - El profesor solo puede cambiar baneado de estudiantes de su grado.
--      - El desarrollador puede todo.
-- ---------------------------------------------------------------------
create or replace function public.rs_guardia_perfiles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  mi_rol   text := public.rs_mi_rol();
  mi_plan  text := (select plan from public.perfiles where id = auth.uid());
  baneo    boolean := public.rs_baneado(auth.uid());
  cambio   text := '';
  jwt_role text := nullif(auth.role(), '');
begin
  -- v90.1: distingue el rol JWT del cliente del dueño efectivo de la
  -- funcion SECURITY DEFINER. Dentro de la funcion, current_user SIEMPRE
  -- es 'postgres', asi que la comparacion anterior con ese nombre dejaba
  -- pasar cualquier cambio de plan/rol/grado/baneo de cualquier cliente.
  -- Logica identica al hotfix de produccion:
  --   - service_role viaja en el JWT (Edge Functions).
  --   - postgres/supabase_admin llegan por sesion SQL sin JWT.
  if jwt_role = 'service_role'
     or (jwt_role is null and session_user in ('postgres', 'service_role', 'supabase_admin')) then
    return new;
  end if;

  if auth.uid() is null then
    raise exception 'Solo usuarios autenticados pueden modificar perfiles.';
  end if;

  if new.rol is distinct from old.rol then cambio := 'rol'; end if;
  -- v79: el plan es columna protegida; lo concede admin/desarrollador (o luego, el pago)
  if new.plan is distinct from old.plan then cambio := coalesce(nullif(cambio,'')||', ','')||'plan'; end if;
  -- v63: el estudiante puede COMPLETAR su grado si esta vacio (no cambiarlo despues)
  if new.grado is distinct from old.grado
     and not (old.grado is null and new.grado is not null and new.grado <> '' and mi_rol = 'estudiante') then
    cambio := coalesce(nullif(cambio,'')||', ','')||'grado';
  end if;
  if new.baneado is distinct from old.baneado then cambio := coalesce(nullif(cambio,'')||', ','')||'baneado'; end if;

  if cambio = '' then
    return new;  -- solo nombre/puntos: permitido para uno mismo
  end if;

  if mi_plan = 'desarrollador' then
    return new;  -- plan desarrollador (solo la cuenta autorizada): todos los grupos y usuarios
  end if;

  if mi_rol = 'profesor' and cambio = 'baneado' then
    if old.rol = 'estudiante' and old.grado = public.rs_mi_grado() then
      return new;  -- banear/desbanear estudiantes de su grado
    end if;
    raise exception 'Como profesor solo puedes banear estudiantes de tu grado (%).', public.rs_mi_grado();
  end if;

  raise exception 'No tienes permiso para modificar % en perfiles.', cambio;
end;
$$;

drop trigger if exists rs_guardia_perfiles_trg on public.perfiles;
create trigger rs_guardia_perfiles_trg
  before update on public.perfiles
  for each row execute function public.rs_guardia_perfiles();

-- ---------------------------------------------------------------------
-- 8) NOTA SOBRE PERMISOS POR COLUMNA
--    La restriccion "el estudiante solo cambia nombre y puntos" la aplica
--    el trigger rs_guardia_perfiles (seccion 7), que rechaza con un error
--    claro cualquier intento de tocar rol, grado o baneado sin permiso.
--    Esto tambien deja al profesor y al admin operar baneado/rol/grado
--    desde el Panel de Supervision sin permisos adicionales.
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- 9) DERECHO AL OLVIDO (v62): cada usuario puede borrar su propia fila de
--    progreso y su perfil (boton "Borrar mis datos de la nube" en Ajustes).
--    Baneados no pueden (les aplica el bloqueo general).
-- ---------------------------------------------------------------------
drop policy if exists progreso_delete_propio on public.progreso;
create policy progreso_delete_propio on public.progreso
  for delete to authenticated
  using (user_id = auth.uid() and not public.rs_baneado(auth.uid()));

drop policy if exists perfiles_delete_propio on public.perfiles;
create policy perfiles_delete_propio on public.perfiles
  for delete to authenticated
  using (id = auth.uid() and not public.rs_baneado(auth.uid()));

-- ---------------------------------------------------------------------
-- 10) LIMPIEZA UNICA PARA PROYECTOS EXISTENTES (v62): versiones anteriores
--     de la app subian la contraseña recordada en texto plano dentro de
--     progreso.datos->'rec'. Este comando la elimina de todas las filas.
--     Ejecutar una sola vez despues de desplegar la app v62.
-- ---------------------------------------------------------------------
update public.progreso set datos = datos - 'rec' where datos ? 'rec';

-- ---------------------------------------------------------------------
-- 11) TAREAS DEL PROFESOR (v63): el profesor asigna trabajo a su grado y
--     el estudiante lo ve en el camino. Baneados fuera.
-- ---------------------------------------------------------------------
create table if not exists public.tareas (
  id       uuid primary key default gen_random_uuid(),
  profesor uuid references auth.users (id) on delete cascade,
  grado    text not null,
  titulo   text not null,
  detalle  text,
  creada   timestamptz not null default now()
);
alter table public.tareas enable row level security;

drop policy if exists tareas_select on public.tareas;
drop policy if exists tareas_insert_profesor on public.tareas;
drop policy if exists tareas_delete_propio on public.tareas;

create policy tareas_select on public.tareas
  for select to authenticated
  using (
    not public.rs_baneado(auth.uid())
    and (
      public.rs_es_admin()
      or (public.rs_mi_rol() = 'profesor' and grado = public.rs_mi_grado())
      or (public.rs_mi_rol() = 'estudiante' and grado = public.rs_mi_grado())
    )
  );

create policy tareas_insert_profesor on public.tareas
  for insert to authenticated
  with check (
    not public.rs_baneado(auth.uid())
    and (
      public.rs_es_admin()
      or (public.rs_mi_rol() = 'profesor' and grado = public.rs_mi_grado())
    )
  );

create policy tareas_delete_propio on public.tareas
  for delete to authenticated
  using (
    not public.rs_baneado(auth.uid())
    and (profesor = auth.uid() or public.rs_es_admin())
  );

-- ---------------------------------------------------------------------
-- 12) AUDITORIA (v63): registro minimo de acciones sensibles (baneos y
--     borrado de datos en la nube). El cliente inserta; solo admin lee.
-- ---------------------------------------------------------------------
create table if not exists public.auditoria (
  id       bigint generated always as identity primary key,
  actor    uuid references auth.users (id) on delete set null,
  accion   text not null,
  detalle  text,
  creado   timestamptz not null default now()
);
alter table public.auditoria enable row level security;

drop policy if exists auditoria_insert on public.auditoria;
drop policy if exists auditoria_select_admin on public.auditoria;

create policy auditoria_insert on public.auditoria
  for insert to authenticated
  with check (actor = auth.uid() and not public.rs_baneado(auth.uid()));

create policy auditoria_select_admin on public.auditoria
  for select to authenticated
  using (public.rs_es_admin());

-- ---------------------------------------------------------------------
-- 13) GUARDIAN DE PUNTOS (v63): limita la inflacion de puntos desde el
--     cliente. Un estudiante no puede ganar mas de +500 monedas por
--     actualizacion (una sesion activa gana ~100-250 al dia). El desarrollador
--     no esta limitado. Complemento server-side de la v62.
-- ---------------------------------------------------------------------
create or replace function public.rs_guardia_puntos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.puntos is null then
    return new;
  end if;
  if (select plan from public.perfiles where id = auth.uid()) is distinct from 'desarrollador' then
    if tg_op = 'INSERT' and new.puntos > 500 then
      new.puntos := 500;
    elsif tg_op = 'UPDATE' and old.puntos is not null and new.puntos > old.puntos
          and new.puntos - old.puntos > 500 then
      new.puntos := old.puntos + 500;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists rs_guardia_puntos_ins on public.perfiles;
create trigger rs_guardia_puntos_ins
  before insert on public.perfiles
  for each row execute function public.rs_guardia_puntos();

drop trigger if exists rs_guardia_puntos_upd on public.perfiles;
create trigger rs_guardia_puntos_upd
  before update on public.perfiles
  for each row execute function public.rs_guardia_puntos();

-- NOTA v63 - Verificacion de correo: activala gratis en el dashboard de
-- Supabase (Authentication > Providers > Email > "Confirm email"). Con ella,
-- las cuentas sin verificar no consumen cupos de verdad.

-- ---------------------------------------------------------------------
-- 13) SUSCRIPCIONES PUSH (v68): endpoints de notificaciones por usuario.
--     El cliente guarda su suscripcion (endpoint + claves Web Push) y la
--     Edge Function supabase/functions/enviar-push usa la clave PRIVADA
--     VAPID guardada como secreto para enviarle avisos al navegador.
--     Nota: las politicas de borrado no exigen rs_baneado porque el
--     derecho al olvido (derecho a desuscribirse) pesa mas.
-- ---------------------------------------------------------------------
create table if not exists public.push_suscripciones (
  usuario  uuid references auth.users (id) on delete cascade,
  endpoint text primary key,
  claves   jsonb,
  creado   timestamptz not null default now()
);
alter table public.push_suscripciones enable row level security;

drop policy if exists push_select_propio on public.push_suscripciones;
drop policy if exists push_insert_propio on public.push_suscripciones;
drop policy if exists push_delete_propio on public.push_suscripciones;

create policy push_select_propio on public.push_suscripciones
  for select to authenticated
  using (usuario = auth.uid() and not public.rs_baneado(auth.uid()));

create policy push_insert_propio on public.push_suscripciones
  for insert to authenticated
  with check (usuario = auth.uid() and not public.rs_baneado(auth.uid()));

create policy push_delete_propio on public.push_suscripciones
  for delete to authenticated
  using (usuario = auth.uid());

-- ---------------------------------------------------------------------
-- 14) DUELOS PERSISTENTES (v70): guarda el estado de la sala de duelo
--     en vivo para que sobreviva a un refresco de la pagina. Los
--     participantes (anfitrion y rival) pueden leer/escribir la fila de
--     SU duelo; nadie mas la ve. El canal Realtime sigue siendo el medio
--     de comunicacion en vivo; esta tabla es solo respaldo. Las respuestas
--     se guardan en columnas separadas (respuestas_a = anfitrion,
--     respuestas_r = rival) para que ambos puedan escribir sin pisarse.
-- ---------------------------------------------------------------------
create table if not exists public.duelos (
  codigo      text primary key,
  anfitrion   uuid not null references auth.users (id) on delete cascade,
  rival       uuid references auth.users (id) on delete cascade,
  estado      text not null default 'sala' check (estado in ('sala','juego','fin')),
  preguntas   jsonb,
  respuestas_a jsonb not null default '{}'::jsonb,
  respuestas_r jsonb not null default '{}'::jsonb,
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
alter table public.duelos enable row level security;

drop policy if exists duelos_participantes on public.duelos;

create policy duelos_participantes on public.duelos
  for all to authenticated
  using (auth.uid() = anfitrion or auth.uid() = rival)
  with check (auth.uid() = anfitrion or auth.uid() = rival);

-- ---------------------------------------------------------------------
-- PERMISOS DE LAS HELPERS (revision de supervision): por defecto Postgres
-- concede EXECUTE a PUBLIC sobre toda funcion nueva; se revoca a anon y
-- public y se concede solo a authenticated (las politicas RLS se ejecutan
-- con los privilegios de quien consulta y las necesitan).
-- ---------------------------------------------------------------------
revoke execute on function public.rs_baneado(uuid) from public, anon;
grant execute on function public.rs_baneado(uuid) to authenticated;
revoke execute on function public.rs_mi_rol() from public, anon;
grant execute on function public.rs_mi_rol() to authenticated;
revoke execute on function public.rs_mi_grado() from public, anon;
grant execute on function public.rs_mi_grado() to authenticated;
revoke execute on function public.rs_es_admin() from public, anon;
grant execute on function public.rs_es_admin() to authenticated;
revoke execute on function public.rs_profesor_de(text) from public, anon;
grant execute on function public.rs_profesor_de(text) to authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan): comparar contra produccion.
--
-- 1. Volcar produccion y comparar (el contenido exacto de las 3 migraciones
--    ya registradas en el proyecto - endurecimiento de permisos,
--    2026-11-30 - no es visible desde el repo; comparar el dump con este
--    archivo antes de dar M1 por cerrado):
--      supabase db dump --db-url "<URL_PRODUCCION>" -f /tmp/prod.sql --schema public
--
-- 2. En produccion (SQL Editor), estas consultas deben coincidir con una
--    base vacia reconstruida desde este archivo:
--      select tablename from pg_tables where schemaname='public' order by 1;
--        -> auditoria, duelos, perfiles, progreso, push_suscripciones, tareas
--      select routine_name from information_schema.routines
--       where routine_schema='public' order by 1;
--        -> handle_new_user, rs_baneado, rs_cupo_usuarios, rs_es_admin,
--           rs_guardia_perfiles, rs_guardia_puntos, rs_mi_grado, rs_mi_rol,
--           rs_profesor_de
--      select conname from pg_constraint
--       where conrelid='public.perfiles'::regclass and contype='c' order by 1;
--        -> perfiles_plan_check, perfiles_rol_check
--
-- 3. Objeto 10 (limpieza unica v62): es un UPDATE puntual; en una base
--    vacia no hace nada y en produccion ya se aplico. Se conserva por
--    fidelidad con schema.sql.
--
-- 4. Esta base NO crea (pendiente, fases M2 y M3): liga_publica,
--    extensiones pg_cron/pg_net, rs_push_racha + job rs-racha-diaria,
--    rs_purgar + job rs-purga, rs_mi_plan, rs_tope_desarrollador,
--    rs_ops_puntos / rs_registrar_puntos (v84).
-- 5. Permisos de las helpers (revision de supervision): anon NO debe poder
--    ejecutarlas por REST; authenticated SI (las politicas lo requieren).
--      select has_function_privilege('anon', 'public.rs_mi_rol()', 'execute'),
--             has_function_privilege('authenticated', 'public.rs_mi_rol()', 'execute');
--        -> false, true   (repetir con rs_baneado, rs_mi_grado, rs_es_admin,
--           rs_profesor_de)
-- 6. La guardia decide por auth.role(), nunca por current_user (issue #89,
--    punto 1; current_user dentro de SECURITY DEFINER es siempre 'postgres'):
--      select prosrc like '%auth.role()%' and prosrc not like '%current_user in%'
--        from pg_proc where oid = 'public.rs_guardia_perfiles'::regproc;
--        -> true
--    Prueba funcional (con sesion real, en transaccion con rollback):
--      begin;
--        select set_config('request.jwt.claims',
--          json_build_object('sub', (select id from public.perfiles
--                             where plan = 'basico' limit 1),
--                            'role', 'authenticated')::text, true);
--        set local role authenticated;
--        update public.perfiles set plan = 'desarrollador' where id = auth.uid();
--          -> ERROR: No tienes permiso para modificar plan en perfiles.
--      rollback;
-- =====================================================================
