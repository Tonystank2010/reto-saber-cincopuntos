-- =====================================================================
-- Senales del piloto (plan del 10 de diciembre de 2026, tarea anadida
-- por la duena) - AGREGADOS POR DIA PARA LAS SENALES DEL PILOTO
-- supabase/migrations/20261210130000_senales_piloto.sql
--
-- QUE ENTREGA: por dia, los conteos que necesita la tabla "Las tres
-- senales" de docs/planeacion/PROPUESTA-P03.md, medidos SIN nombres,
-- correos ni ids:
--   * personas_activas y respuestas (lo mismo que rs_uso_diario ya da).
--   * regresos: cuantas personas activas ese dia tambien lo estuvieron
--     el dia anterior (senal 1: regreso al dia siguiente).
--   * personas_ayer: cuantas personas activas hubo el dia anterior,
--     para calcular el porcentaje de regreso:
--       regreso_al_dia_siguiente(%) = regresos / personas_ayer * 100
--     Umbral del piloto (P03): al menos 40 %.
--   La senal 2 (preguntas por sesion) se calcula con respuestas /
--   personas_activas (ver docs/piloto/SENALES.md para el limite de este
--   proxy: el servidor no registra sesiones, solo operaciones de puntos).
--   La senal 3 (preguntas que nadie entiende) es manual (docentes, P09):
--   no sale de la base de datos.
--
-- POR QUE UNA FUNCION NUEVA Y NO AMPLIAR rs_uso_diario: cambiar el
-- tipo de retorno de una funcion exige borrarla y recrearla (CREATE OR
-- REPLACE no permite cambiar las columnas), lo que romperia la prueba
-- pgTAP ya escrita de rs_uso_diario (proargnames fijos) y a quien la
-- consulte por posicion. Esta migracion deja rs_uso_diario intacta y
-- agrega privado.rs_senales_datos() + public.rs_senales() siguiendo el
-- MISMO patron (20261204120000_uso_diario.sql):
--   * Lectura protegida en privado (PostgREST no expone el esquema):
--     SECURITY DEFINER porque las politicas RLS de rs_ops_puntos solo
--     dejan a cada usuario ver sus filas y un agregado de todos no
--     saldria.
--   * Envoltorio publico SECURITY INVOKER (el linter no lo marca) que
--     verifica ANTES de leer que quien llama tiene plan 'desarrollador'
--     con (select auth.uid()) (patron M5). anon sin EXECUTE.
--   * Tope de filas: maximo 400 dias hacia atras (con un dia extra de
--     margen para poder comparar con el dia anterior).
--   * Solo conteos por dia: nunca usuario, correo ni id en el resultado.
--
-- NO APLICAR SIN AUTORIZACION: la duena revisa, hace backup y aplica.
-- Prueba: supabase/tests/senales_piloto.sql (solo en local o instancia
-- desechable, NUNCA en produccion).
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES (fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.rs_ops_puntos') is null then
    raise exception 'PRECONDICION: no existe public.rs_ops_puntos; esta en produccion desde el hotfix 20261130 (o migracion 20261130137000 en bases nuevas).';
  end if;
  if to_regclass('public.perfiles') is null then
    raise exception 'PRECONDICION: no existe public.perfiles; aplicar el baseline 20261130130000 primero.';
  end if;
  if to_regnamespace('privado') is null then
    raise exception 'PRECONDICION: no existe el esquema privado (migracion 20261130134000).';
  end if;
  if not exists (
    select 1 from pg_namespace n
    where n.nspname = 'privado'
      and has_schema_privilege('authenticated', n.oid, 'USAGE')
  ) then
    raise exception 'PRECONDICION: authenticated no tiene USAGE en el esquema privado (migracion 20261130134000).';
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 1) LECTURA PROTEGIDA (esquema privado, no expuesta por PostgREST)
-- ---------------------------------------------------------------------
create or replace function privado.rs_senales_datos(p_dias integer default 90)
returns table (dia date, personas_activas bigint, respuestas bigint, regresos bigint, personas_ayer bigint)
language sql
stable
security definer
set search_path = public
as $$
  with dias as (
    -- Un dia extra de margen para que el dia mas antiguo pueda compararse
    -- con su dia anterior.
    select o.creado::date as dia, o.usuario
    from public.rs_ops_puntos o
    where o.creado >= now() - make_interval(days => greatest(least(coalesce(p_dias, 90), 400), 1) + 1)
  ),
  por_dia as (
    select dia, count(*) as respuestas, count(distinct usuario) as personas
    from dias
    group by dia
  ),
  pares as (
    -- Personas activas en un dia que tambien lo estuvieron el dia anterior.
    select distinct a.dia, a.usuario
    from dias a
    join dias b on b.usuario = a.usuario and b.dia = a.dia - 1
  )
  select
    p.dia,
    p.personas       as personas_activas,
    p.respuestas     as respuestas,
    count(s.usuario) as regresos,
    coalesce((select q.personas from por_dia q where q.dia = p.dia - 1), 0) as personas_ayer
  from por_dia p
  left join pares s on s.dia = p.dia
  group by p.dia, p.personas, p.respuestas
  order by p.dia desc
  limit 400;
$$;

-- EXECUTE explicito (mismo patron que privado.rs_uso_diario_datos): el
-- envoltorio publico es security invoker, asi que quien llama necesita
-- poder ejecutar la funcion interna.
revoke all on function privado.rs_senales_datos(integer) from public, anon;
grant execute on function privado.rs_senales_datos(integer) to authenticated;

-- ---------------------------------------------------------------------
-- 2) ENVOLTORIO PUBLICO: security invoker, solo el plan desarrollador
-- ---------------------------------------------------------------------
create or replace function public.rs_senales(p_dias integer default 90)
returns table (dia date, personas_activas bigint, respuestas bigint, regresos bigint, personas_ayer bigint)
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
    raise exception 'Las senales del piloto solo puede consultarlas el rol desarrollador.';
  end if;
  return query
    select * from privado.rs_senales_datos(p_dias);
end;
$$;

-- La funcion heredaria concesiones viejas si se reejecuta: partir de cero.
-- anon NO puede ejecutarla; authenticated puede LLAMARLA, pero el cuerpo
-- rechaza a quien no tenga plan desarrollador.
revoke all on function public.rs_senales(integer) from public, anon, authenticated;
grant execute on function public.rs_senales(integer) to authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor, DESPUES de aplicar:
--
--   1. Las dos funciones existen:
--        select n.nspname, p.proname from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--        where (n.nspname, p.proname) in
--              (('public','rs_senales'), ('privado','rs_senales_datos'));
--          -> 2 filas
--
--   2. El envoltorio NO es security definer (el linter no debe marcarlo):
--        select prosecdef from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--        where n.nspname='public' and p.proname='rs_senales';
--          -> f
--
--   3. Columnas devueltas: solo dia, personas_activas, respuestas,
--      regresos, personas_ayer (nunca ids, correos ni nombres):
--        select proargnames from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--        where n.nspname='public' and p.proname='rs_senales';
--          -> {p_dias,dia,personas_activas,respuestas,regresos,personas_ayer}
--
--   4. Permisos: anon sin EXECUTE, authenticated con EXECUTE:
--        select has_function_privilege('anon', 'public.rs_senales(integer)', 'EXECUTE');  -> f
--        select has_function_privilege('authenticated', 'public.rs_senales(integer)', 'EXECUTE'); -> t
--
--   5. Prueba funcional con rollback (una sesion desarrollador y una no):
--        begin;
--          set local role anon;
--          select * from public.rs_senales(7);   -- ERROR de permisos
--          rollback; begin;
--          select set_config('request.jwt.claims',
--            json_build_object('sub',(select id from public.perfiles where plan='basico' limit 1),'role','authenticated')::text, true);
--          set local role authenticated;
--          select * from public.rs_senales(7);   -- ERROR: solo el rol desarrollador
--          rollback; begin;
--          -- con plan desarrollador: filas agregadas
--          alter table public.perfiles disable trigger rs_tope_desarrollador_trg;
--          update public.perfiles set plan='desarrollador' where id = auth.uid();
--          alter table public.perfiles enable trigger rs_tope_desarrollador_trg;
--          select dia, personas_activas, respuestas, regresos, personas_ayer,
--                 round(100.0 * regresos / nullif(personas_ayer, 0), 1) as regreso_pct
--          from public.rs_senales(7) limit 5;   -- ninguna columna identifica personas
--        rollback;
--
--   6. Prueba pgTAP automatizada: supabase/tests/senales_piloto.sql
--      (SOLO contra Supabase local o instancia desechable; NUNCA produccion:
--        psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 -f supabase/tests/senales_piloto.sql
--      Resultado esperado: 17 pruebas, todas ok.)
-- =====================================================================
