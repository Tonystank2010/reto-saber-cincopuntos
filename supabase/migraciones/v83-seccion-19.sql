-- MIGRACION v83 - seccion 19 del schema.sql, lista para pegar en el SQL Editor.
-- Origen: supabase/schema.sql (seccion 19, identica a este archivo).
-- Pasos: 1 quitar restriccion vieja de plan, 2 migrar datos,
--        3 default y restriccion nueva de plan, 4 restriccion de rol.
-- Ejecutar UNA sola vez. Si falla, la base queda intacta hasta el paso que fallo.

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
-- El correo autorizado se lee del Vault (secreto rs_correo_autorizado),
-- nunca escrito en el repo (regla 3 del plan).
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
