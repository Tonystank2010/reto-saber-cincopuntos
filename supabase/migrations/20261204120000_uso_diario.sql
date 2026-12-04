-- =====================================================================
-- T6 (plan del 4/5 de diciembre) - VISTA AGREGADA DE USO PARA LA DUENA
-- supabase/migrations/20261204120000_uso_diario.sql
--
-- Que entrega: por dia, CUANTAS personas activas y CUANTAS respuestas
-- se registraron en el servidor. Sin nombres, correos ni ids: solo
-- (dia, personas_activas, respuestas).
--
-- Fuente de datos: public.rs_ops_puntos (M6/hotfix 20261130). Cada
-- operacion de puntos se registra cuando el juego confirma una respuesta
-- con sesion iniciada (una fila por respuesta puntuable). Por eso:
--   * personas_activas = usuarios distintos con al menos una operacion ese dia.
--   * respuestas       = numero de operaciones ese dia.
-- Limitacion documentada: los usuarios SIN sesion no generan operaciones,
-- asi que esta vista mide el uso autenticado (el mismo limite tiene el
-- registro de puntos del servidor; ver nota del issue #89 sobre M6).
--
-- Diseno de seguridad (patron M9, 20261204100000):
--   * La lectura protegida vive en privado.rs_uso_diario_datos():
--     SECURITY DEFINER dentro del esquema privado, que PostgREST NO expone.
--     Es necesaria porque las politicas RLS de progreso/rs_ops_puntos solo
--     dejan a cada usuario ver sus filas y un agregado de todos no saldria.
--   * El envoltorio publico rs_uso_diario() es SECURITY INVOKER (no definer,
--     el linter no lo marca), solo ejecutable por authenticated, y verifica
--     ANTES de leer que quien llama tiene plan 'desarrollador'
--     (patron de rs_tope_desarrollador: el plan solo lo puede tener la
--     cuenta autorizada en el Vault). anon no tiene EXECUTE.
--   * La verificacion de identidad usa (select auth.uid()) para que el
--     planificador fije el initplan una sola vez (patron M5).
--   * Tope de filas: maximo 400 dias hacia atras (1 anio con margen).
--
-- NO APLICAR SIN AUTORIZACION: la duena revisa, hace backup y aplica.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES (regla 2: fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.rs_ops_puntos') is null then
    raise exception 'PRECONDICION: no existe public.rs_ops_puntos; esta en produccion desde el hotfix 20261130 (o migracion 20261130137000 en bases nuevas).';
  end if;
  if to_regclass('public.perfiles') is null then
    raise exception 'PRECONDICION: no existe public.perfiles; aplicar el baseline 20261130130000 primero.';
  end if;
  if not exists (
    select 1 from pg_namespace n
    where n.nspname = 'privado'
      and has_schema_privilege('authenticated', n.oid, 'USAGE')
  ) then
    raise exception 'PRECONDICION: el esquema privado no existe o authenticated no tiene USAGE (migracion 20261130134000).';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1) LECTURA PROTEGIDA (esquema privado, no expuesta por PostgREST)
-- ---------------------------------------------------------------------
create or replace function privado.rs_uso_diario_datos(p_dias integer default 90)
returns table (dia date, personas_activas bigint, respuestas bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.creado::date                     as dia,
    count(distinct o.usuario)          as personas_activas,
    count(*)                           as respuestas
  from public.rs_ops_puntos o
  where o.creado >= now() - make_interval(days => greatest(least(coalesce(p_dias, 90), 400), 1))
  group by 1
  order by 1 desc
  limit 400;
$$;

-- EXECUTE explicito (mismo patron que privado.rs_liga_datos en M9): el
-- envoltorio publico es security invoker, asi que quien llama necesita
-- poder ejecutar la funcion interna.
revoke all on function privado.rs_uso_diario_datos(integer) from public, anon;
grant execute on function privado.rs_uso_diario_datos(integer) to authenticated;

-- ---------------------------------------------------------------------
-- 2) ENVOLTORIO PUBLICO: security invoker, solo el plan desarrollador
-- ---------------------------------------------------------------------
create or replace function public.rs_uso_diario(p_dias integer default 90)
returns table (dia date, personas_activas bigint, respuestas bigint)
language plpgsql
stable
security invoker
set search_path = public
as $$
begin
  -- Solo el rol desarrollador (patron rs_tope_desarrollador: el plan
  -- desarrollador solo puede tenerlo la cuenta autorizada del Vault).
  if coalesce((
    select plan
    from public.perfiles
    where id = (select auth.uid())
  ), '') <> 'desarrollador' then
    raise exception 'El uso agregado solo puede consultarlo el rol desarrollador.';
  end if;
  return query
    select * from privado.rs_uso_diario_datos(p_dias);
end;
$$;

-- La funcion heredaria concesiones viejas si se reejecuta: partir de cero.
-- anon NO puede ejecutarla; authenticated puede LLAMARLA, pero el cuerpo
-- rechaza a quien no tenga plan desarrollador.
revoke all on function public.rs_uso_diario(integer) from public, anon, authenticated;
grant execute on function public.rs_uso_diario(integer) to authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor, DESPUES de aplicar:
--
--   1. Las dos funciones existen:
--        select n.nspname, p.proname from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--        where (n.nspname, p.proname) in
--              (('public','rs_uso_diario'), ('privado','rs_uso_diario_datos'));
--          -> 2 filas
--
--   2. El envoltorio NO es security definer (el linter no debe marcarlo):
--        select prosecdef from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--        where n.nspname='public' and p.proname='rs_uso_diario';
--          -> f
--
--   3. Columnas devueltas: solo dia, personas_activas, respuestas (nunca
--      ids, correos ni nombres):
--        select proargnames from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--        where n.nspname='public' and p.proname='rs_uso_diario';
--          -> {p_dias,dia,personas_activas,respuestas}
--
--   4. Permisos: anon sin EXECUTE, authenticated con EXECUTE:
--        select has_function_privilege('anon', 'public.rs_uso_diario(integer)', 'EXECUTE');  -> f
--        select has_function_privilege('authenticated', 'public.rs_uso_diario(integer)', 'EXECUTE'); -> t
--
--   5. Prueba funcional con rollback (una sesion desarrollador y una no):
--        begin;
--          -- sin sesion (anon) no puede ni llamarla:
--          set local role anon;
--          select * from public.rs_uso_diario(7);   -- ERROR de permisos
--          rollback; begin;
--          -- authenticated sin plan desarrollador: rechazo por plan
--          select set_config('request.jwt.claims',
--            json_build_object('sub',(select id from public.perfiles where plan='basico' limit 1),'role','authenticated')::text, true);
--          set local role authenticated;
--          select * from public.rs_uso_diario(7);   -- ERROR: solo el rol desarrollador
--          rollback; begin;
--          -- con plan desarrollador: filas agregadas (dia, personas, respuestas)
--          alter table public.perfiles disable trigger rs_tope_desarrollador_trg;
--          update public.perfiles set plan='desarrollador' where id = auth.uid();  -- con la sesion autorizada
--          alter table public.perfiles enable trigger rs_tope_desarrollador_trg;
--          select * from public.rs_uso_diario(7) limit 5;  -- filas; ninguna columna identifica personas
--        rollback;
--
--   6. Prueba pgTAP automatizada: supabase/tests/uso_diario.sql
--      (SOLO contra Supabase local o instancia desechable; NUNCA produccion:
--        psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/uso_diario.sql
--      Resultado esperado: 12 pruebas, todas ok.)
-- =====================================================================
