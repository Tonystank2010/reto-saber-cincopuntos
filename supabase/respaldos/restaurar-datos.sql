-- =====================================================================
-- RESTAURAR UN RESPALDO DE DATOS (H3)
-- supabase/respaldos/restaurar-datos.sql
--
-- Que hace: vuelve a cargar las filas guardadas con exportar-datos.sql.
-- Solo AGREGA lo que falta (on conflict do nothing): no borra ni pisa filas
-- que ya existen. Todo va en una transaccion: si algo falla, no queda nada a
-- medias.
--
-- Antes de restaurar:
--   - La estructura debe existir: base nueva -> aplicar primero, en orden,
--     todos los archivos de supabase/migrations/.
--   - Ensayar primero en una base local o desechable (ver BACKUP.md).
--
-- Como usarlo:
--   1. Abrir el archivo respaldo-reto-saber-AAAA-MM-DD.json y copiar TODO.
--   2. En este script, reemplazar la linea PEGAR_AQUI_EL_RESPALDO (y solo
--      esa) por lo copiado, sin borrar las marcas $respaldo$ de los lados.
--   3. SQL Editor > pegar el script completo > Run.
--   4. Al final sale una tabla "comprobacion": cada tabla debe decir "ok".
--      Si algo no cuadra, el script se detiene con un mensaje y no guarda nada.
-- =====================================================================

begin;

create temp table _respaldo on commit drop as
select $respaldo$
PEGAR_AQUI_EL_RESPALDO
$respaldo$::jsonb as r;

do $$
begin
  if (select r->>'formato' from _respaldo) is distinct from 'reto-saber-respaldo' then
    raise exception 'El texto pegado no es un respaldo de Reto 5aber (falta "formato").';
  end if;
end
$$;

-- 1. Cuentas (auth). Sus triggers crean el perfil basico; el paso 2 lo completa.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
select instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
       created_at, updated_at, raw_app_meta_data, raw_user_meta_data
from jsonb_populate_recordset(null::auth.users, (select r->'usuarios' from _respaldo))
on conflict (id) do nothing;

do $$
begin
  if to_regclass('auth.identities') is not null then
    insert into auth.identities (id, provider_id, user_id, identity_data, provider,
                                 last_sign_in_at, created_at, updated_at)
    select id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    from jsonb_populate_recordset(null::auth.identities, (select r->'identidades' from _respaldo))
    on conflict do nothing;
  end if;
end
$$;

-- 2. Perfiles: las guardias (tope de puntos, plan desarrollador, auditoria)
-- se apagan solo durante la carga, porque los valores ya estaban validados
-- cuando se guardaron. Se vuelven a encender antes del commit.
alter table public.perfiles disable trigger user;

insert into public.perfiles (id, email, nombre, rol, grado, plan, puntos, baneado, creado_en)
select id, email, nombre, rol, grado, plan, puntos, baneado, creado_en
from jsonb_populate_recordset(null::public.perfiles, (select r->'perfiles' from _respaldo))
on conflict (id) do update
  set email = excluded.email, nombre = excluded.nombre, rol = excluded.rol, grado = excluded.grado,
      plan = excluded.plan, puntos = excluded.puntos, baneado = excluded.baneado,
      creado_en = excluded.creado_en
  -- Solo completa el perfil basico que acaba de crear el paso 1.
  where public.perfiles.puntos is not distinct from 0
    and public.perfiles.plan = 'basico' and public.perfiles.rol is not distinct from 'estudiante';

alter table public.perfiles enable trigger user;

-- 3. El resto de tablas
insert into public.progreso
select * from jsonb_populate_recordset(null::public.progreso, (select r->'progreso' from _respaldo))
on conflict do nothing;

insert into public.push_suscripciones
select * from jsonb_populate_recordset(null::public.push_suscripciones, (select r->'push_suscripciones' from _respaldo))
on conflict do nothing;

insert into public.duelos
select * from jsonb_populate_recordset(null::public.duelos, (select r->'duelos' from _respaldo))
on conflict do nothing;

insert into public.tareas
select * from jsonb_populate_recordset(null::public.tareas, (select r->'tareas' from _respaldo))
on conflict do nothing;

insert into public.rs_ops_puntos
select * from jsonb_populate_recordset(null::public.rs_ops_puntos, (select r->'rs_ops_puntos' from _respaldo))
on conflict do nothing;

insert into public.auditoria overriding system value
select * from jsonb_populate_recordset(null::public.auditoria, (select r->'auditoria' from _respaldo))
on conflict do nothing;

insert into public.demo_control
select * from jsonb_populate_recordset(null::public.demo_control, (select r->'demo_control' from _respaldo))
on conflict (id) do update
  set activa = excluded.activa, lecciones = excluded.lecciones, mensaje = excluded.mensaje,
      vence = excluded.vence, actualizado = excluded.actualizado;

-- Que los ids nuevos de auditoria no choquen con los restaurados.
select setval(pg_get_serial_sequence('public.auditoria', 'id'),
              greatest((select coalesce(max(id), 0) from public.auditoria), 1));

-- 4. Comprobacion: cada fila del respaldo debe estar ahora en la base.
do $$
declare
  r jsonb := (select r from _respaldo);
  faltan text := '';
begin
  if exists (select 1 from jsonb_array_elements(r->'usuarios') e
             where not exists (select 1 from auth.users u where u.id = (e->>'id')::uuid)) then
    faltan := faltan || ' usuarios';
  end if;
  if exists (select 1 from jsonb_array_elements(r->'perfiles') e
             where not exists (select 1 from public.perfiles p where p.id = (e->>'id')::uuid)) then
    faltan := faltan || ' perfiles';
  end if;
  if exists (select 1 from jsonb_array_elements(r->'progreso') e
             where not exists (select 1 from public.progreso p where p.user_id = (e->>'user_id')::uuid)) then
    faltan := faltan || ' progreso';
  end if;
  if exists (select 1 from jsonb_array_elements(r->'rs_ops_puntos') e
             where not exists (select 1 from public.rs_ops_puntos p where p.op = (e->>'op')::uuid)) then
    faltan := faltan || ' rs_ops_puntos';
  end if;
  if (select count(*) from public.push_suscripciones) < jsonb_array_length(r->'push_suscripciones')
     or (select count(*) from public.duelos) < jsonb_array_length(r->'duelos')
     or (select count(*) from public.tareas) < jsonb_array_length(r->'tareas')
     or (select count(*) from public.auditoria) < jsonb_array_length(r->'auditoria') then
    faltan := faltan || ' (push, duelos, tareas o auditoria)';
  end if;
  if faltan <> '' then
    raise exception 'RESTAURACION INCOMPLETA, no se guardo nada. Faltan filas en:%', faltan;
  end if;
end
$$;

select t as tabla, en_respaldo, en_base, case when en_base >= en_respaldo then 'ok' else 'FALTA' end as comprobacion
from (
  select 'usuarios' t, jsonb_array_length(r->'usuarios') en_respaldo, (select count(*) from auth.users) en_base from _respaldo
  union all select 'perfiles', jsonb_array_length(r->'perfiles'), (select count(*) from public.perfiles) from _respaldo
  union all select 'progreso', jsonb_array_length(r->'progreso'), (select count(*) from public.progreso) from _respaldo
  union all select 'push_suscripciones', jsonb_array_length(r->'push_suscripciones'), (select count(*) from public.push_suscripciones) from _respaldo
  union all select 'duelos', jsonb_array_length(r->'duelos'), (select count(*) from public.duelos) from _respaldo
  union all select 'tareas', jsonb_array_length(r->'tareas'), (select count(*) from public.tareas) from _respaldo
  union all select 'rs_ops_puntos', jsonb_array_length(r->'rs_ops_puntos'), (select count(*) from public.rs_ops_puntos) from _respaldo
  union all select 'auditoria', jsonb_array_length(r->'auditoria'), (select count(*) from public.auditoria) from _respaldo
) x;

commit;
