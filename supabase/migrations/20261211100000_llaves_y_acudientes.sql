-- =====================================================================
-- Llaves de acceso y acudientes (11-dic-2026, pedido de la duena)
-- supabase/migrations/20261211100000_llaves_y_acudientes.sql
--
-- 1. LLAVES DE ACCESO. Mientras se registra la aplicacion en Google, nadie
--    se registra libremente: cada cuenta nueva necesita una llave que
--    entrega la duena (formato RS-XXXX-XXXX-XXXX, un uso por defecto).
--    * privado.llaves_acceso: las llaves (esquema privado: PostgREST no lo
--      expone; solo se ven desde el SQL Editor).
--    * privado.rs_crear_llaves(n, nota, usos, dias): genera llaves al azar
--      (60 bits; no se pueden adivinar) y las devuelve para copiarlas.
--    * privado.correos_permitidos: correos que pueden registrarse sin llave
--      (por ejemplo, para crear una cuenta a mano desde el panel).
--    * public.rs_llave_valida(codigo): la usa el formulario ANTES de crear
--      la cuenta; solo responde true/false y no gasta la llave.
--    * Trigger BEFORE INSERT en auth.users (privado.rs_exigir_llave): si la
--      llave no existe, esta vencida, desactivada o ya se gasto, el registro
--      falla (signUp devuelve error y no se crea el usuario). Si sirve, se
--      gasta en la misma transaccion (con bloqueo de fila: dos registros a
--      la vez no pueden usar la misma llave de un uso). La llave se borra de
--      los metadatos del usuario y queda anotada en privado.llaves_usos.
--
-- 2. ACUDIENTES (menores de 18). Si el registro dice menor='true', el
--    correo del acudiente es obligatorio (si falta o no parece un correo,
--    el registro falla). Queda en privado.acudientes con un token al azar.
--    * public.rs_panel_acudiente(token): lo que ve el acudiente en
--      /acudiente.html?t=<token>: nombre de usuario, curso, prueba, dias de
--      practica de los ultimos 7 dias, respuestas y aciertos de la semana y
--      el historial de 8 semanas. Nunca devuelve correos ni ids.
--    * public.rs_acudiente_responder(token, autoriza): el acudiente
--      autoriza (o retira la autorizacion de) los resumenes semanales.
--    * public.rs_resumen_acudientes(): SOLO service_role (la funcion
--      programada resumen-acudientes). Devuelve, por estudiante con
--      acudiente autorizado, los datos del correo semanal y guarda la foto
--      de la semana (aciertos y respuestas acumulados) para calcular la
--      semana siguiente por diferencia.
--
-- Datos de la semana: salen de progreso.datos (lo que el juego ya sube):
-- users.<correo>.dd (fechas con al menos una respuesta), .ok y .tot.
--
-- NO APLICAR SIN AUTORIZACION: la duena revisa, hace backup y la pega en
-- el SQL Editor. Prueba: supabase/tests/llaves_acudientes.sql (solo en
-- local o en una base desechable, NUNCA en produccion).
-- Reversion: al final del archivo.
-- =====================================================================

do $$
begin
  if to_regnamespace('privado') is null then
    raise exception 'PRECONDICION: no existe el esquema privado (migracion 20261130134000).';
  end if;
  if to_regclass('public.perfiles') is null or to_regclass('public.progreso') is null then
    raise exception 'PRECONDICION: faltan perfiles o progreso (baseline 20261130130000).';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1. Llaves de acceso
-- ---------------------------------------------------------------------
create table if not exists privado.llaves_acceso (
  codigo text primary key check (codigo ~ '^RS-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  nota text,
  usos_max integer not null default 1 check (usos_max between 1 and 500),
  usos integer not null default 0 check (usos >= 0),
  vence timestamptz,
  activa boolean not null default true,
  creada timestamptz not null default now()
);
alter table privado.llaves_acceso enable row level security;

create table if not exists privado.llaves_usos (
  user_id uuid primary key,
  codigo text not null,
  usado timestamptz not null default now()
);
alter table privado.llaves_usos enable row level security;

create table if not exists privado.correos_permitidos (
  correo text primary key check (correo = lower(correo)),
  nota text,
  creado timestamptz not null default now()
);
alter table privado.correos_permitidos enable row level security;

revoke all on privado.llaves_acceso, privado.llaves_usos, privado.correos_permitidos
  from public, anon, authenticated;

-- Genera n llaves al azar. Uso (SQL Editor):
--   select * from privado.rs_crear_llaves(15, 'Piloto colegio X', 1, 30);
create or replace function privado.rs_crear_llaves(
  p_n integer, p_nota text default null, p_usos integer default 1, p_dias integer default null)
returns setof text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sin 0/O ni 1/I para no confundir
  b bytea;
  c text;
  i integer;
  k integer;
begin
  if p_n is null or p_n < 1 or p_n > 500 then
    raise exception 'p_n debe estar entre 1 y 500';
  end if;
  for i in 1..p_n loop
    loop
      b := extensions.gen_random_bytes(12);
      c := 'RS-';
      for k in 0..11 loop
        c := c || substr(abc, (get_byte(b, k) % 32) + 1, 1);
        if k in (3, 7) then c := c || '-'; end if;
      end loop;
      begin
        insert into privado.llaves_acceso (codigo, nota, usos_max, vence)
        values (c, p_nota, coalesce(p_usos, 1),
                case when p_dias is null then null else now() + make_interval(days => p_dias) end);
        exit;
      exception when unique_violation then
        -- choque improbable: se genera otra
      end;
    end loop;
    return next c;
  end loop;
end;
$$;
revoke all on function privado.rs_crear_llaves(integer, text, integer, integer) from public, anon, authenticated;

create or replace function privado.rs_llave_sirve(p_codigo text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from privado.llaves_acceso l
    where l.codigo = upper(btrim(coalesce(p_codigo, '')))
      and l.activa and l.usos < l.usos_max
      and (l.vence is null or l.vence > now())
  );
$$;
revoke all on function privado.rs_llave_sirve(text) from public, anon, authenticated;
-- Patron del proyecto (M10, 20261210100000): el cuerpo protegido vive en privado
-- (PostgREST no lo expone) y en public queda un envoltorio SECURITY INVOKER, asi el
-- linter de seguridad no avisa. anon necesita usage en privado SOLO para estas
-- funciones: las tablas de privado siguen revocadas y ninguna otra funcion de
-- privado es ejecutable por public/anon (comprobado en la prueba).
grant usage on schema privado to anon, authenticated, service_role;
grant execute on function privado.rs_llave_sirve(text) to anon, authenticated;

-- Envoltorio publico (lo llama el formulario). Solo true/false.
create or replace function public.rs_llave_valida(p_codigo text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when p_codigo is null or length(p_codigo) > 24 then false
    else privado.rs_llave_sirve(p_codigo)
  end;
$$;
revoke all on function public.rs_llave_valida(text) from public;
grant execute on function public.rs_llave_valida(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Acudientes
-- ---------------------------------------------------------------------
create table if not exists privado.acudientes (
  estudiante uuid primary key references auth.users(id) on delete cascade,
  correo text not null check (correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token uuid not null unique default gen_random_uuid(),
  autorizado boolean not null default false,
  autorizado_en timestamptz,
  invitado timestamptz,
  creado timestamptz not null default now()
);
alter table privado.acudientes add column if not exists invitado timestamptz;
alter table privado.acudientes enable row level security;

create table if not exists privado.acudiente_semanas (
  estudiante uuid not null references auth.users(id) on delete cascade,
  semana date not null,
  ok integer not null default 0,
  tot integer not null default 0,
  dias integer not null default 0,
  primary key (estudiante, semana)
);
alter table privado.acudiente_semanas enable row level security;

revoke all on privado.acudientes, privado.acudiente_semanas from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Trigger BEFORE INSERT en auth.users: llave y acudiente
--    (se ejecuta despues de on_auth_user_created, el cupo: orden alfabetico)
-- ---------------------------------------------------------------------
create or replace function privado.rs_exigir_llave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ll text := upper(btrim(coalesce(new.raw_user_meta_data->>'llave', '')));
  v_correo text := lower(coalesce(new.email, ''));
  fila privado.llaves_acceso%rowtype;
  acu text := lower(btrim(coalesce(new.raw_user_meta_data->>'acudiente', '')));
begin
  if coalesce(new.raw_user_meta_data->>'menor', '') = 'true' then
    if acu !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or acu = v_correo then
      raise exception 'ACUDIENTE: si tienes menos de 18 anos, escribe el correo de tu acudiente.'
        using errcode = 'P0001';
    end if;
  end if;

  if exists (select 1 from privado.correos_permitidos p where p.correo = v_correo) then
    new.raw_user_meta_data := coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'llave';
    return new;
  end if;

  select * into fila from privado.llaves_acceso l
  where l.codigo = ll
  for update;

  if not found or not fila.activa or fila.usos >= fila.usos_max
     or (fila.vence is not null and fila.vence <= now()) then
    raise exception 'LLAVE: la llave de acceso no es valida, esta vencida o ya se uso.'
      using errcode = 'P0001';
  end if;

  update privado.llaves_acceso set usos = usos + 1 where codigo = fila.codigo;
  insert into privado.llaves_usos (user_id, codigo) values (new.id, fila.codigo)
  on conflict (user_id) do nothing;
  new.raw_user_meta_data := coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'llave';
  return new;
end;
$$;
revoke all on function privado.rs_exigir_llave() from public, anon, authenticated;

drop trigger if exists on_auth_user_llave on auth.users;
create trigger on_auth_user_llave
  before insert on auth.users
  for each row execute function privado.rs_exigir_llave();

-- Perfil automatico: igual que en 20261210150000 (rol siempre estudiante)
-- y, si es menor, guarda el acudiente.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  acu text := lower(btrim(coalesce(new.raw_user_meta_data->>'acudiente', '')));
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
  if coalesce(new.raw_user_meta_data->>'menor', '') = 'true' and acu <> '' then
    insert into privado.acudientes (estudiante, correo) values (new.id, acu)
    on conflict (estudiante) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Datos de un estudiante para el acudiente (desde progreso.datos)
-- ---------------------------------------------------------------------
create or replace function privado.rs_datos_estudiante(p_estudiante uuid)
returns table (nombre text, grado text, examen text, dias7 integer, ok integer, tot integer)
language sql
stable
security definer
set search_path = ''
as $$
  with p as (
    select pf.nombre, pf.grado, lower(pf.email) as correo, pr.datos
    from public.perfiles pf
    left join public.progreso pr on pr.user_id = pf.id
    where pf.id = p_estudiante
  ), u as (
    select p.nombre, p.grado, coalesce(p.datos->'users'->p.correo, p.datos->'users'->(p.datos->>'cur'), '{}'::jsonb) as d from p
  )
  select u.nombre, u.grado,
         nullif(u.d->>'examen', ''),
         (select count(distinct f)::integer
            from jsonb_array_elements_text(
              case when jsonb_typeof(u.d->'dd') = 'array' then u.d->'dd' else '[]'::jsonb end) f
           where f ~ '^\d{4}-\d{2}-\d{2}$' and f::date > current_date - 7),
         coalesce(case when (u.d->>'ok') ~ '^\d+$' then (u.d->>'ok')::integer end, 0),
         coalesce(case when (u.d->>'tot') ~ '^\d+$' then (u.d->>'tot')::integer end, 0)
  from u;
$$;
revoke all on function privado.rs_datos_estudiante(uuid) from public, anon, authenticated;

-- Panel del acudiente (anon con el token del enlace del correo).
create or replace function privado.rs_panel_acudiente_datos(p_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  a privado.acudientes%rowtype;
  d record;
  ult privado.acudiente_semanas%rowtype;
begin
  select * into a from privado.acudientes where token = p_token;
  if not found then return null; end if;
  select * into d from privado.rs_datos_estudiante(a.estudiante);
  select * into ult from privado.acudiente_semanas
   where estudiante = a.estudiante order by semana desc limit 1;
  return jsonb_build_object(
    'nombre', d.nombre, 'grado', d.grado, 'examen', d.examen,
    'autorizado', a.autorizado,
    'dias_7', coalesce(d.dias7, 0),
    'respuestas_semana', greatest(0, coalesce(d.tot, 0) - coalesce(ult.tot, 0)),
    'aciertos_semana', greatest(0, coalesce(d.ok, 0) - coalesce(ult.ok, 0)),
    'respuestas_total', coalesce(d.tot, 0),
    'aciertos_total', coalesce(d.ok, 0),
    'semanas', coalesce((
      select jsonb_agg(jsonb_build_object('semana', s.semana, 'dias', s.dias,
               'respuestas', s.tot - coalesce(s.tot_prev, 0), 'aciertos', s.ok - coalesce(s.ok_prev, 0))
             order by s.semana)
      from (select w.*, lag(w.tot) over (order by w.semana) as tot_prev,
                   lag(w.ok) over (order by w.semana) as ok_prev
              from privado.acudiente_semanas w
             where w.estudiante = a.estudiante
             order by w.semana desc limit 8) s), '[]'::jsonb)
  );
end;
$$;
revoke all on function privado.rs_panel_acudiente_datos(uuid) from public;
grant execute on function privado.rs_panel_acudiente_datos(uuid) to anon, authenticated;

create or replace function public.rs_panel_acudiente(p_token uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select privado.rs_panel_acudiente_datos(p_token); $$;
revoke all on function public.rs_panel_acudiente(uuid) from public;
grant execute on function public.rs_panel_acudiente(uuid) to anon, authenticated;

create or replace function privado.rs_acudiente_responder_datos(p_token uuid, p_autoriza boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update privado.acudientes
     set autorizado = coalesce(p_autoriza, false),
         autorizado_en = case when coalesce(p_autoriza, false) then now() else null end
   where token = p_token;
  return found;
end;
$$;
revoke all on function privado.rs_acudiente_responder_datos(uuid, boolean) from public;
grant execute on function privado.rs_acudiente_responder_datos(uuid, boolean) to anon, authenticated;

create or replace function public.rs_acudiente_responder(p_token uuid, p_autoriza boolean)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select privado.rs_acudiente_responder_datos(p_token, p_autoriza); $$;
revoke all on function public.rs_acudiente_responder(uuid, boolean) from public;
grant execute on function public.rs_acudiente_responder(uuid, boolean) to anon, authenticated;

-- Resumen semanal: solo la funcion programada (service_role).
-- Devuelve una fila por acudiente autorizado (resumen) y, UNA sola vez, una
-- fila por acudiente sin autorizar (autorizado=false: correo para pedir la
-- autorizacion; queda marcado en invitado). Con p_guardar=false no escribe nada.
create or replace function privado.rs_resumen_acudientes_datos(p_guardar boolean)
returns table (correo text, token uuid, autorizado boolean, nombre text, examen text,
               dias integer, respuestas integer, aciertos integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  a privado.acudientes%rowtype;
  d record;
  ult privado.acudiente_semanas%rowtype;
  hoy date := current_date;
begin
  for a in select * from privado.acudientes loop
    if not a.autorizado and a.invitado is not null then
      continue;
    end if;
    if p_guardar and not a.autorizado then
      update privado.acudientes set invitado = now() where estudiante = a.estudiante;
    end if;
    select * into d from privado.rs_datos_estudiante(a.estudiante);
    select * into ult from privado.acudiente_semanas w
     where w.estudiante = a.estudiante and w.semana < hoy order by w.semana desc limit 1;
    correo := a.correo; token := a.token; autorizado := a.autorizado;
    nombre := d.nombre; examen := d.examen; dias := coalesce(d.dias7, 0);
    respuestas := greatest(0, coalesce(d.tot, 0) - coalesce(ult.tot, 0));
    aciertos := greatest(0, coalesce(d.ok, 0) - coalesce(ult.ok, 0));
    if p_guardar and a.autorizado then
      insert into privado.acudiente_semanas (estudiante, semana, ok, tot, dias)
      values (a.estudiante, hoy, coalesce(d.ok, 0), coalesce(d.tot, 0), coalesce(d.dias7, 0))
      on conflict (estudiante, semana) do update
        set ok = excluded.ok, tot = excluded.tot, dias = excluded.dias;
    end if;
    return next;
  end loop;
end;
$$;
revoke all on function privado.rs_resumen_acudientes_datos(boolean) from public, anon, authenticated;
grant execute on function privado.rs_resumen_acudientes_datos(boolean) to service_role;

create or replace function public.rs_resumen_acudientes(p_guardar boolean default true)
returns table (correo text, token uuid, autorizado boolean, nombre text, examen text,
               dias integer, respuestas integer, aciertos integer)
language sql
security invoker
set search_path = ''
as $$ select * from privado.rs_resumen_acudientes_datos(p_guardar); $$;
revoke all on function public.rs_resumen_acudientes(boolean) from public, anon, authenticated;
grant execute on function public.rs_resumen_acudientes(boolean) to service_role;

-- =====================================================================
-- REVERSION (no recomendado; deja el registro libre otra vez):
--   drop trigger if exists on_auth_user_llave on auth.users;
--   drop function if exists public.rs_llave_valida(text), public.rs_panel_acudiente(uuid),
--     public.rs_acudiente_responder(uuid, boolean), public.rs_resumen_acudientes(boolean);
--   revoke usage on schema privado from anon, service_role;
--   y volver a crear handle_new_user como en 20261210150000.
-- =====================================================================
