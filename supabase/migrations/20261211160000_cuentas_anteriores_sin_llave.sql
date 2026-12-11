-- v128 (11-dic, pedido de la duena): las cuentas que ya estaban registradas antes de las llaves
-- de acceso no necesitan llave. NO SE APLICA SOLO: la duena lo pega en el SQL Editor de Supabase.
--
-- Como funciona: se crea una llave "de cuentas anteriores" (activa, sin vencimiento) y se anota su
-- uso para cada usuario de auth.users que todavia no tenga llave. Asi rs_mi_llave() la devuelve y
-- el juego no pide nada. Las cuentas nuevas siguen necesitando su propia llave al registrarse.
-- Idempotente: se puede ejecutar mas de una vez.

insert into privado.llaves_acceso (codigo, nota, usos_max, vence, activa)
values ('RS-ANTI-GUAS-CUEN', 'Cuentas registradas antes de las llaves de acceso', 500, null, true)
on conflict (codigo) do nothing;

insert into privado.llaves_usos (user_id, codigo)
select u.id, 'RS-ANTI-GUAS-CUEN'
from auth.users u
where not exists (select 1 from privado.llaves_usos x where x.user_id = u.id)
on conflict (user_id) do nothing;

-- VERIFICACION (solo lectura): no debe quedar ningun usuario sin llave.
--   select count(*) as sin_llave
--   from auth.users u
--   where not exists (select 1 from privado.llaves_usos x where x.user_id = u.id);
--   -- esperado: 0
