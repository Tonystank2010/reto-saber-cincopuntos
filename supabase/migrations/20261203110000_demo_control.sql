-- =====================================================================
-- v99 (3 de diciembre de 2026) - INTERRUPTOR DE LA DEMOSTRACION
--
-- La demo (public/juego/demo.html, generada por tools/generar-demo.cjs)
-- consulta esta tabla al abrir y cada 30 minutos. La duena la controla
-- desde Table Editor > demo_control (una sola fila, id = 1):
--   activa     true/false  -> enciende o apaga la demo en todos los equipos
--   vence      fecha       -> ultimo dia de uso (la demo tiene ademas un tope
--                             fijo en el archivo: 31 de marzo de 2027)
--   lecciones  1 a 5       -> lecciones jugables por area
--   mensaje    texto       -> se muestra cuando la demo esta cerrada
-- Borrar la fila tambien cierra la demo. Sin internet, la demo usa la
-- ultima respuesta durante 72 horas como maximo.
--
-- Seguridad: la tabla no guarda datos personales. anon y authenticated
-- solo pueden LEER estas cuatro columnas; nadie puede escribir por la API
-- (solo la duena desde el panel o el SQL Editor).
--
-- PASOS (persona duena): backup y ejecutar este archivo en el SQL Editor.
-- Idempotente: se puede ejecutar varias veces (no cambia una fila existente).
-- =====================================================================

create table if not exists public.demo_control (
  id smallint primary key default 1 check (id = 1),
  activa boolean not null default true,
  vence date not null default date '2027-01-31',
  lecciones smallint not null default 3 check (lecciones between 1 and 5),
  mensaje text check (mensaje is null or char_length(mensaje) <= 200),
  actualizado timestamptz not null default now()
);

comment on table public.demo_control is
  'Interruptor de la demostracion (una fila). Lectura publica de activa, vence, lecciones y mensaje; escritura solo desde el panel.';

alter table public.demo_control enable row level security;

drop policy if exists demo_control_lectura on public.demo_control;
create policy demo_control_lectura on public.demo_control
  for select to anon, authenticated
  using (true);

revoke all on public.demo_control from anon, authenticated;
grant select (activa, vence, lecciones, mensaje) on public.demo_control to anon, authenticated;

insert into public.demo_control (id) values (1) on conflict (id) do nothing;

-- VERIFICACION: falla si algo no quedo bien
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.demo_control'::regclass) then
    raise exception 'VERIFICACION: demo_control debe tener RLS activo';
  end if;
  if (select count(*) from public.demo_control) <> 1 then
    raise exception 'VERIFICACION: demo_control debe tener exactamente una fila';
  end if;
  if has_table_privilege('anon', 'public.demo_control', 'insert')
     or has_table_privilege('anon', 'public.demo_control', 'update')
     or has_table_privilege('anon', 'public.demo_control', 'delete')
     or has_table_privilege('authenticated', 'public.demo_control', 'insert')
     or has_table_privilege('authenticated', 'public.demo_control', 'update')
     or has_table_privilege('authenticated', 'public.demo_control', 'delete') then
    raise exception 'VERIFICACION: anon y authenticated no deben poder escribir en demo_control';
  end if;
  if not has_column_privilege('anon', 'public.demo_control', 'activa', 'select') then
    raise exception 'VERIFICACION: anon debe poder leer demo_control.activa';
  end if;
  if has_column_privilege('anon', 'public.demo_control', 'actualizado', 'select') then
    raise exception 'VERIFICACION: anon no debe leer demo_control.actualizado';
  end if;
end
$$;
