-- =====================================================================
-- Reto 5aber · Cinco Puntos — Script SQL completo para Supabase (plan Free)
-- Ejecutar TODO este archivo en el SQL Editor de Supabase, de una sola vez.
-- Es idempotente: se puede volver a ejecutar sin romper nada (usa IF NOT
-- EXISTS / DROP POLICY IF EXISTS antes de crear).
--
-- Contenido:
--   1. Tabla public.perfiles (vinculada a auth.users) y public.progreso.
--   2. Trigger de cupo: maximo 50 usuarios registrados, con error claro.
--   3. Trigger handle_new_user: crea el perfil automaticamente al registrarse.
--   4. Funciones helper SECURITY DEFINER (evitan recursion en RLS).
--   5. Politicas RLS: baneados sin acceso; estudiante edita solo sus puntos;
--      profesor gestiona solo su grado; admin controla todo.
-- =====================================================================

-- ---------------------------------------------------------------------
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
-- autorizado (v83), sin baneo. El correo NO va escrito aqui (regla 3 del
-- plan): vive en el secreto rs_correo_autorizado del Vault. Fallo seguro:
-- sin secreto, rs_es_admin() devuelve false.
create or replace function public.rs_es_admin()
returns boolean
language plpgsql stable security definer set search_path = public, vault
as $$
declare
  v_correo text;
begin
  if public.rs_baneado(auth.uid())
     or coalesce((select plan from public.perfiles where id = auth.uid()), '') <> 'desarrollador' then
    return false;
  end if;
  select lower(decrypted_secret) into v_correo
    from vault.decrypted_secrets
   where name = 'rs_correo_autorizado'
   limit 1;
  if v_correo is null or v_correo = '' then
    return false;
  end if;
  return exists (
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
begin
  -- v79.1: postgres (SQL Editor) y service_role (Edge Functions) administran
  -- perfiles sin JWT; el publico (anon/authenticated) sigue bloqueado.
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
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
-- 15) NOTIFICACIONES AUTOMATICAS (v71): aviso diario de racha en peligro.
--     Un job programado (pg_cron) llama a la Edge Function enviar-push a
--     las 19:00 hora de Colombia (00:00 UTC); la funcion calcula a quien
--     avisar: racha de 1 o mas, ultima actividad AYER (hoy aun nada) y
--     sin protector de racha.
--
--     Pasos manuales (una sola vez, en este orden):
--     1. Habilita las extensiones (este archivo ya lo intenta):
--          create extension if not exists pg_cron;
--          create extension if not exists pg_net;
--        (si tu proyecto no las ofrece, activa pg_cron y pg_net en
--         Database > Extensions del dashboard).
--     2. Redespliega la funcion: supabase functions deploy enviar-push
--     3. Guarda la clave SERVICE_ROLE en el vault (NUNCA en codigo del
--        cliente). Dashboard > Settings > API > service_role key:
--          select vault.create_secret('PEGAR_AQUI_LA_SERVICE_ROLE_KEY','rs_service_role');
--     4. Verifica que el job quedo programado:
--          select jobname, schedule, active from cron.job;
--        y prueba a mano:
--          select public.rs_push_racha();
-- ---------------------------------------------------------------------
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.rs_push_racha()
returns void
language plpgsql
security definer
set search_path = public, vault, extensions
as $$
declare
  v_key text;
begin
  select decrypted_secret into v_key
    from vault.decrypted_secrets
   where name = 'rs_service_role'
   limit 1;
  if v_key is null then
    return; -- sin secreto configurado, no hace nada (no falla el cron)
  end if;
  perform net.http_post(
    url := 'https://ifvfqjveresbgrupfqae.supabase.co/functions/v1/enviar-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body := jsonb_build_object('tipo', 'racha')
  );
end;
$$;

-- reprograma sin duplicar (borra el job anterior si existia)
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job where jobname = 'rs-racha-diaria' loop
    perform cron.unschedule(v_id);
  end loop;
end $$;
select cron.schedule('rs-racha-diaria', '0 0 * * *', $$ select public.rs_push_racha(); $$);

-- ---------------------------------------------------------------------
-- 16) RETENCION Y LIMPIEZA (v74): purga automatica de datos antiguos.
--     Minimizacion de datos (Ley 1581 de 2012, art. 4 lit. e): no se
--     conservan datos mas tiempo del necesario.
--       - duelos terminados (estado = 'fin') con mas de 30 dias desde su
--         ultima actualizacion: ya no sirven para reanudar nada.
--       - auditoria con mas de 180 dias (6 meses): periodo de retencion
--         declarado en la politica de privacidad.
--     La funcion es SECURITY DEFINER para poder borrar aunque las
--     politicas RLS de los usuarios no autoricen al rol del cron. Se
--     ejecuta a diario y es idempotente (reprogramar no duplica jobs).
-- ---------------------------------------------------------------------
create or replace function public.rs_purgar()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.duelos
   where estado = 'fin'
     and actualizado < now() - interval '30 days';
  delete from public.auditoria
   where creado < now() - interval '180 days';
end;
$$;

-- reprograma sin duplicar (borra el job anterior si existia)
do $$
declare v_id bigint;
begin
  for v_id in select jobid from cron.job where jobname = 'rs-purga' loop
    perform cron.unschedule(v_id);
  end loop;
end $$;
select cron.schedule('rs-purga', '30 5 * * *', $$ select public.rs_purgar(); $$);

-- ---------------------------------------------------------------------
-- 17) PLANES Y ROL ESCOLAR (v83): dos ejes en perfiles
--     rol:  estudiante | profesor (solo significa algo dentro del plan educativo)
--     plan: basico | educativo | pro | premium | desarrollador
--     - Toda cuenta nueva arranca con rol='estudiante' y plan='basico'
--       (seccion 3).
--     - 'desarrollador' es el plan de acceso total del dueno del proyecto:
--       SOLO puede tenerlo el correo autorizado (secreto rs_correo_autorizado
--       del Vault, nunca escrito en el repo) y SOLO se concede por SQL
--       directo; nada en la app lo asigna y nadie
--       puede concederselo desde la app.
--     - educativo lo paga una institucion: beneficios de pro para su grupo;
--       la tarjeta de supervision y baneo es solo del profesor.
--     - El plan lo concede el dueno del proyecto por SQL (mas adelante, el
--       pago automatico lo hara una Edge Function con service_role). El
--       guardia (seccion 7) bloquea que alguien suba su propio plan.
-- ---------------------------------------------------------------------

alter table public.perfiles
  add column if not exists plan
  text not null default 'basico'
  check (plan in ('basico','educativo','pro','premium','desarrollador'));

-- ampliar la restriccion de rol para incluir 'desarrollador'
do $$
declare c text;
begin
  select conname into c from pg_constraint
    where conrelid = 'public.perfiles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%estudiante%';
  if c is not null then
    execute 'alter table public.perfiles drop constraint ' || c;
  end if;
end $$;
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('estudiante','profesor'));

create or replace function public.rs_mi_plan()
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce((select plan from public.perfiles where id = auth.uid()), 'basico');
$$;

-- tope duro: el plan desarrollador solo existe para el correo autorizado (una sola cuenta)
create or replace function public.rs_tope_desarrollador()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare n int;
  v_correo text;
begin
  if new.plan = 'desarrollador' and (tg_op = 'INSERT' or old.plan is distinct from 'desarrollador') then
    select lower(decrypted_secret) into v_correo
      from vault.decrypted_secrets
     where name = 'rs_correo_autorizado'
     limit 1;
    if v_correo is null or v_correo = '' then
      raise exception 'Falta el secreto rs_correo_autorizado en el Vault: no se puede conceder el plan desarrollador.';
    end if;
    if not exists (
      select 1 from auth.users u
      where u.id = new.id and lower(u.email) = v_correo
    ) then
      raise exception 'El plan desarrollador solo puede tenerlo la cuenta autorizada (se otorga solo desde la base de datos).';
    end if;
    select count(*) into n from public.perfiles p
      join auth.users u on u.id = p.id
      where p.plan = 'desarrollador' and p.id is distinct from new.id
        and lower(u.email) = v_correo;
    if n >= 1 then
      raise exception 'Ya existe una cuenta con el plan desarrollador.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists rs_tope_desarrollador_trg on public.perfiles;
create trigger rs_tope_desarrollador_trg
  before insert or update on public.perfiles
  for each row execute function public.rs_tope_desarrollador();

-- Menor privilegio (M9, linter de seguridad): sin EXECUTE publico.
-- El trigger funciona igual (PostgreSQL verifica EXECUTE al crear el
-- trigger, no al dispararse); authenticated conserva rs_mi_plan porque
-- la usan las politicas RLS y el juego con sesion activa.
revoke execute on function public.rs_tope_desarrollador() from public, anon, authenticated;
revoke execute on function public.rs_mi_plan() from public, anon;

-- ---------------------------------------------------------------------
-- 18) SIMPLIFICACION DE ROLES (v81): estudiante | profesor | desarrollador
--     - El rol 'admin' desaparece: su poder se concentra en 'desarrollador'
--       (solo el dueno del proyecto, tope 3 de la seccion 17).
--     - Las cuentas 'admin' existentes bajan a 'estudiante'; el dueno les
--       concede 'profesor' a mano si corresponde.
--     - El profesor solo vigila y expulsa (banea) estudiantes de SU grado.
--     - El desarrollador ve todos los grupos y usuarios, y puede expulsar
--       grupos completos o personas (panel y estadisticas).
-- ---------------------------------------------------------------------

update public.perfiles set rol = 'estudiante' where rol = 'admin';

do $$
declare c text;
begin
  select conname into c from pg_constraint
    where conrelid = 'public.perfiles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%estudiante%';
  if c is not null then
    execute 'alter table public.perfiles drop constraint ' || c;
  end if;
end $$;
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('estudiante','profesor'));

-- ---------------------------------------------------------------------
-- 19) PLANES EN LUGAR DE ROLES (v83)
--     - El eje "rol" desaparece de la interfaz y queda reducido a lo
--       escolar: estudiante | profesor (solo significa algo dentro del
--       plan educativo).
--     - Planes: basico | educativo | pro | premium | desarrollador.
--       * basico: el plan por defecto de toda cuenta nueva.
--       * educativo: lo paga una institucion; beneficios de pro para su
--         grupo; solo el profesor tiene tarjeta de supervision y baneo.
--       * pro y premium: pago individual (premium = todos los beneficios).
--       * desarrollador: acceso total; SOLO puede tenerlo el correo
--         autorizado y solo se concede desde la base de datos.
--     Migracion de datos existentes y nuevas restricciones.
-- ---------------------------------------------------------------------

-- 1) quitar PRIMERO la restriccion vieja de plan (gratis/pro/premium/premium_plus):
--    los datos todavia tienen los valores viejos y la nueva restriccion los
--    rechazaria si se creara antes de migrar.
do $$
declare c text;
begin
  select conname into c from pg_constraint
    where conrelid = 'public.perfiles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%plan%';
  if c is not null then
    execute 'alter table public.perfiles drop constraint ' || c;
  end if;
end $$;

-- 2) migracion de datos (sin restriccion de plan activa)
update public.perfiles p set plan = 'desarrollador'
  from auth.users u
  where u.id = p.id and p.rol = 'desarrollador'
    and lower(u.email) = (select lower(decrypted_secret)
                            from vault.decrypted_secrets
                           where name = 'rs_correo_autorizado' limit 1);
update public.perfiles set plan = 'premium' where plan = 'premium_plus';
update public.perfiles set plan = 'basico' where plan = 'gratis' or plan is null or plan = '';
update public.perfiles set plan = 'educativo' where rol = 'profesor' and plan = 'basico';
update public.perfiles set rol = 'estudiante' where rol is null or rol not in ('estudiante','profesor');

-- 3) default nuevo y restriccion nueva de plan (valida los datos ya migrados)
alter table public.perfiles alter column plan set default 'basico';
alter table public.perfiles add constraint perfiles_plan_check
  check (plan in ('basico','educativo','pro','premium','desarrollador'));

do $$
declare c text;
begin
  select conname into c from pg_constraint
    where conrelid = 'public.perfiles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%estudiante%';
  if c is not null then
    execute 'alter table public.perfiles drop constraint ' || c;
  end if;
end $$;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('estudiante','profesor'));

-- ---------------------------------------------------------------------
-- FIN. Verificacion rapida en el SQL Editor:
--   select public.rs_purgar();          -> no debe fallar
--   select * from cron.job;             -> debe listar rs-racha-diaria y rs-purga
--   select public.rs_mi_plan();         -> 'basico' (o tu plan)
--   select count(*) from public.perfiles where plan='desarrollador';  -> 1 (solo el correo autorizado)
--   select count(*) from public.duelos where estado='fin' and actualizado < now() - interval '30 days';  -> 0 tras la purga
--   select count(*) from public.auditoria where creado < now() - interval '180 days';                    -> 0 tras la purga
-- ---------------------------------------------------------------------
