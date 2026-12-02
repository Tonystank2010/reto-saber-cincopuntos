-- =====================================================================
-- M9 (plan del 2 de diciembre de 2026, tarea Mistral 1)
-- REVOKE DE EXECUTE PUBLICO EN DOS FUNCIONES (avisos del linter)
--
-- PostgreSQL concede EXECUTE a PUBLIC por defecto al crear una funcion.
-- El linter de seguridad de Supabase lo senala para:
--   * public.rs_mi_plan()          (SECURITY DEFINER, creada en M3.3)
--   * public.rs_tope_desarrollador() (funcion de trigger, creada en M3.3)
--
-- Decision de privilegios:
--   * rs_tope_desarrollador(): funcion de trigger. PostgreSQL verifica
--     EXECUTE al crear el trigger, no cada vez que se dispara; se puede
--     revocar a todos los roles sin romper el tope duro.
--   * rs_mi_plan(): la invocan las politicas RLS y el juego cuando hay
--     sesion; la conserva authenticated. anon no la necesita (sin sesion
--     el plan efectivo siempre es 'basico').
--
-- Idempotente: repetir los revoke no tiene efecto adverso.
-- Sin datos: este archivo no crea, mueve ni borra filas.
-- No se aplica automaticamente en produccion: la persona duena decide
-- cuando ejecutarlo en el SQL Editor (igual que las migraciones previas).
-- =====================================================================

revoke execute on function public.rs_tope_desarrollador() from public, anon, authenticated;

revoke execute on function public.rs_mi_plan() from public, anon;

-- VERIFICACION: la migracion falla ruidosamente si el revoke no aplico
-- (se ejecuta con el rol dueno de las migraciones, que puede consultar
-- privilegios de otros roles).
do $$
begin
  if has_function_privilege('anon', 'public.rs_mi_plan()', 'execute') then
    raise exception 'VERIFICACION: anon conserva EXECUTE sobre public.rs_mi_plan()';
  end if;
  if not has_function_privilege('authenticated', 'public.rs_mi_plan()', 'execute') then
    raise exception 'VERIFICACION: authenticated perdio EXECUTE sobre public.rs_mi_plan()';
  end if;
  if has_function_privilege('anon', 'public.rs_tope_desarrollador()', 'execute') then
    raise exception 'VERIFICACION: anon conserva EXECUTE sobre public.rs_tope_desarrollador()';
  end if;
  if has_function_privilege('authenticated', 'public.rs_tope_desarrollador()', 'execute') then
    raise exception 'VERIFICACION: authenticated conserva EXECUTE sobre public.rs_tope_desarrollador()';
  end if;
end
$$;
