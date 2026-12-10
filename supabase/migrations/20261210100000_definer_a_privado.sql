-- =====================================================================
-- M10 (plan del 10 de diciembre de 2026) - FUNCIONES SECURITY DEFINER
-- FUERA DEL ESQUEMA EXPUESTO
-- supabase/migrations/20261210100000_definer_a_privado.sql
--
-- POR QUE: el linter de seguridad de Supabase deja dos avisos porque
-- public.rs_registrar_puntos(uuid, integer) y public.rs_mi_plan() son
-- SECURITY DEFINER y authenticated puede ejecutarlas (avisos
-- 00103_security_definer_executable). El patrón ya validado en
-- 20261130134000_endurecer_helpers.sql y 20261204100000_liga_funcion.sql
-- es: el cuerpo protegido vive en el esquema privado (PostgREST no lo
-- expone) y en public queda un envoltorio SECURITY INVOKER con la misma
-- firma y el mismo resultado. Asi el linter deja de avisar y el juego no
-- cambia una sola linea: sigue llamando rpc('rs_registrar_puntos') y
-- rpc('rs_mi_plan').
--
-- Que hace:
--   (a) Mueve el cuerpo de public.rs_registrar_puntos y public.rs_mi_plan
--       a privado.rs_registrar_puntos_datos y privado.rs_mi_plan_datos
--       (SECURITY DEFINER, set search_path = '', todo calificado con su
--       esquema, misma logica exacta de 20261130137000 y 20261130133000:
--       idempotencia por op, op nula -> 'Operacion invalida' (del hotfix
--       supabase/hotfix/20261130_guardia_y_puntos.sql, que es lo que corre
--       hoy en produccion), tope de 1.000.000, delta 1..500, sin
--       perfil valido -> error).
--   (b) Deja en public los envoltorios con la MISMA firma y el MISMO
--       resultado, ahora SECURITY INVOKER (el linter no avisa).
--   (c) Permisos: anon no ejecuta NINGUNA de las cuatro. authenticated
--       ejecuta los dos envoltorios y las dos funciones de privado
--       (el envoltorio invoker necesita EXECUTE sobre la de privado).
--       Revoke de public en las cuatro para no depender de los
--       privilegios por omision.
--
-- Compatibilidad:
--   * El trigger rs_guardia_puntos y el tope rs_tope_desarrollador_trg
--     siguen disparando dentro de las escrituras sobre perfiles (los
--     triggers se disparan igual aunque la funcion sea definer).
--   * auth.uid() se lee de las credenciales de la peticion (GUC
--     request.jwt.claims), no del current_user, asi que dentro de la
--     funcion SECURITY DEFINER sigue identificando al mismo estudiante.
--   * Las politicas RLS que consultan rs_mi_plan() (o quien la llame por
--     RPC) no cambian: el envoltorio conserva nombre, esquema public,
--     firma y resultado.
--   * rs_ops_puntos sigue sin poder escribirse por fuera de la funcion:
--     la unica escritura ocurre dentro de privado (definer), igual que
--     antes.
--
-- Idempotente: se puede correr varias veces sin error.
-- NO APLICAR SIN AUTORIZACION: la duena revisa, hace backup y aplica.
-- Prueba: supabase/tests/definer_a_privado.sql (solo en local o
-- instancia desechable, NUNCA en produccion).
-- =====================================================================

-- ---------------------------------------------------------------------
-- PRECONDICIONES (fallar de forma visible ante drift)
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.perfiles') is null then
    raise exception 'PRECONDICION: no existe public.perfiles; aplicar el baseline 20261130130000 primero.';
  end if;
  if to_regclass('public.rs_ops_puntos') is null then
    raise exception 'PRECONDICION: no existe public.rs_ops_puntos (migracion 20261130137000).';
  end if;
  if to_regprocedure('public.rs_registrar_puntos(uuid, integer)') is null then
    raise exception 'PRECONDICION: no existe public.rs_registrar_puntos(uuid, integer) (migracion 20261130137000).';
  end if;
  if to_regprocedure('public.rs_mi_plan()') is null then
    raise exception 'PRECONDICION: no existe public.rs_mi_plan() (migracion 20261130133000).';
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
-- (a) CUERPOS PROTEGIDOS EN PRIVADO (SECURITY DEFINER, no expuesto).
--     search_path vacio y nombres calificados: sin sorpresas de esquema.
-- ---------------------------------------------------------------------
create or replace function privado.rs_mi_plan_datos()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select plan from public.perfiles where id = auth.uid()), 'basico');
$$;

create or replace function privado.rs_registrar_puntos_datos(p_op uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  nueva uuid;
  total integer;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;
  if p_op is null then
    raise exception 'Operacion invalida';
  end if;
  if p_delta is null or p_delta < 1 or p_delta > 500 then
    raise exception 'Delta invalido';
  end if;

  insert into public.rs_ops_puntos (op, usuario)
  values (p_op, auth.uid())
  on conflict (op) do nothing
  returning op into nueva;

  if nueva is null then
    select puntos into total
      from public.perfiles
      where id = auth.uid() and baneado = false;
    if total is null then
      raise exception 'Sin perfil valido';
    end if;
    return total;
  end if;

  update public.perfiles
    set puntos = least(coalesce(puntos, 0) + p_delta, 1000000)
    where id = auth.uid() and baneado = false
    returning puntos into total;

  if total is null then
    raise exception 'Sin perfil valido';
  end if;
  return total;
end;
$$;

-- EXECUTE explicito (ademas del privilegio por omision de 20261130134000):
-- authenticated necesita llamarlas desde los envoltorios publicos.
revoke all on function privado.rs_mi_plan_datos() from public, anon, authenticated;
grant execute on function privado.rs_mi_plan_datos() to authenticated;

revoke all on function privado.rs_registrar_puntos_datos(uuid, integer) from public, anon, authenticated;
grant execute on function privado.rs_registrar_puntos_datos(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------
-- (b) ENVOLTORIOS PUBLICOS: misma firma, mismo resultado, INVOKER.
--     El juego sigue llamando rpc('rs_registrar_puntos') y rpc('rs_mi_plan')
--     sin ningun cambio (public/juego/Reto-Saber.html lineas 380 y 5150).
-- ---------------------------------------------------------------------
create or replace function public.rs_mi_plan()
returns text
language sql
stable
security invoker
set search_path = public
as $$
  select privado.rs_mi_plan_datos();
$$;

create or replace function public.rs_registrar_puntos(p_op uuid, p_delta integer)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
begin
  return privado.rs_registrar_puntos_datos(p_op, p_delta);
end;
$$;

-- Partir de cero en los envoltorios (si se reejecuta, no heredar
-- concesiones viejas) y dejarlos solo para authenticated.
revoke all on function public.rs_mi_plan() from public, anon, authenticated;
grant execute on function public.rs_mi_plan() to authenticated;

revoke all on function public.rs_registrar_puntos(uuid, integer) from public, anon, authenticated;
grant execute on function public.rs_registrar_puntos(uuid, integer) to authenticated;

-- =====================================================================
-- VERIFICACION (regla 2 del plan), en el SQL Editor, DESPUES de aplicar:
--
--   1. Las cuatro funciones existen y los envoltorios NO son definer:
--        select n.nspname, p.proname, p.prosecdef
--          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--         where (n.nspname = 'public'  and p.proname in ('rs_mi_plan','rs_registrar_puntos'))
--            or (n.nspname = 'privado' and p.proname in ('rs_mi_plan_datos','rs_registrar_puntos_datos'));
--          -> public: prosecdef = false; privado: prosecdef = true
--
--   2. search_path vacio en las de privado (nombres calificados):
--        select proconfig from pg_proc p
--         join pg_namespace n on n.oid = p.pronamespace
--         where n.nspname = 'privado' and p.proname = 'rs_registrar_puntos_datos';
--          -> {"search_path=\"\""}  (asi guarda Postgres search_path = '')
--
--   3. Permisos (anon fuera de las cuatro; authenticated en todas):
--        select has_function_privilege('anon',          'public.rs_mi_plan()', 'EXECUTE');  -> f
--        select has_function_privilege('anon',          'public.rs_registrar_puntos(uuid,integer)', 'EXECUTE');  -> f
--        select has_function_privilege('anon',          'privado.rs_mi_plan_datos()', 'EXECUTE');  -> f
--        select has_function_privilege('anon',          'privado.rs_registrar_puntos_datos(uuid,integer)', 'EXECUTE');  -> f
--        select has_function_privilege('authenticated', 'public.rs_mi_plan()', 'EXECUTE');  -> t
--        select has_function_privilege('authenticated', 'public.rs_registrar_puntos(uuid,integer)', 'EXECUTE');  -> t
--        select has_function_privilege('authenticated', 'privado.rs_mi_plan_datos()', 'EXECUTE');  -> t
--        select has_function_privilege('authenticated', 'privado.rs_registrar_puntos_datos(uuid,integer)', 'EXECUTE');  -> t
--
--   4. Prueba funcional (con sesion de un estudiante de prueba):
--        begin; set local role authenticated;
--          select set_config('request.jwt.claim.sub', '<UID-DE-PRUEBA>', true);
--          select public.rs_mi_plan();                                  -> 'basico'
--          select public.rs_registrar_puntos(gen_random_uuid(), 30);    -> puntos + 30
--          select public.rs_registrar_puntos(<mismo op>, 30);           -> mismo total (no suma)
--          select public.rs_registrar_puntos(gen_random_uuid(), 600);   -> ERROR 'Delta invalido'
--          select public.rs_registrar_puntos(null, 30);                 -> ERROR 'Operacion invalida'
--        rollback;
--
--   5. El linter de seguridad ya no reporta los dos avisos de
--      security_definer_executable sobre rs_mi_plan y rs_registrar_puntos.
-- =====================================================================
