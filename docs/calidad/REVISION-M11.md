# Revisión M11 · Llaves de acceso y acudientes

- **Fecha:** 11 de diciembre de 2026 (Mistral, plan del 11-dic, issue #200).
- **Revisado:** `supabase/migrations/20261211100000_llaves_y_acudientes.sql` y
  `supabase/tests/llaves_acudientes.sql`, en la rama `claude/affectionate-mayer-q2tf9p`
  (último cambio de la migración: commit `a33789e`).
- **Método:** revisión línea a línea contra el patrón del proyecto (migraciones 134000, M9,
  M10, uso_diario) y los privilegios por omisión del esquema `privado`. **No se ejecutó
  SQL remoto ni local** (ver «Prueba pgTAP» más abajo).
- **Resultado: sin errores que exijan migración de corrección.** Sí hay un hallazgo
  importante de **coordinación entre migración y despliegue** (H1) que la dueña debe leer
  antes de aplicar.

## 1. Los 5 puntos pedidos en la tarea

| Punto | Resultado | Detalle |
|---|---|---|
| Idempotencia | **OK** | Tablas con `create table if not exists`, `alter table ... add column if not exists`, funciones con `create or replace`, trigger con `drop trigger if exists` + `create trigger`, permisos con revoke+grant idempotentes. Se puede pegar dos veces en el SQL Editor sin error y sin duplicar objetos. |
| `set search_path = ''` en toda función `SECURITY DEFINER` | **OK** | Las 6 funciones definer nuevas (`privado.rs_llave_sirve`, `privado.rs_exigir_llave`, `privado.rs_datos_estudiante`, `privado.rs_panel_acudiente_datos`, `privado.rs_acudiente_responder_datos`, `privado.rs_resumen_acudientes_datos`) tienen `set search_path = ''` y todo su cuerpo calificado (`public.perfiles`, `privado.*`, `extensions.gen_random_bytes`, `pg_catalog` implícito). `public.handle_new_user` mantiene `search_path = public` pero **preexistía** (baseline, trigger de Supabase) y no es nueva en esta migración. |
| Ninguna función definer nueva en `public` | **OK** | Las 4 funciones públicas nuevas (`rs_llave_valida`, `rs_panel_acudiente`, `rs_acudiente_responder`, `rs_resumen_acudientes`) son `SECURITY INVOKER` (la pgTAP S1 lo comprueba). `public.handle_new_user` se redefine y sigue siendo definer: es el trigger de registro que ya existía así, con EXECUTE revocado a `public`, `anon` y `authenticated`; el linter no lo avisa y no es llamable por RPC con datos útiles. |
| `anon` solo ejecuta `rs_llave_valida`, `rs_panel_acudiente` y `rs_acudiente_responder` | **OK** | En `public`, anon tiene EXECUTE solo sobre esas tres (y no sobre `rs_resumen_acudientes`, solo `service_role`). En `privado`, anon necesita y recibe EXECUTE solo sobre las tres contrapartes (`rs_llave_sirve`, `rs_panel_acudiente_datos`, `rs_acudiente_responder_datos`), que los envoltorios invoker llaman: la pgTAP S2 comprueba con `has_function_privilege` que es exactamente ese conjunto, y S3 que ninguna tabla de `privado` tiene permisos. Riesgo revisado: `grant usage on schema privado to anon` (nuevo, antes solo `authenticated`) no filtra EXECUTE porque la migración 134000 dejó privilegios por omisión que revocan EXECUTE a `public` en ese esquema; PostgREST no expone `privado`, así que por REST solo se alcanzan los envoltorios. |
| Sin correos ni secretos en el archivo | **OK** | No hay ningún correo, token o secreto escrito: los correos solo aparecen como expresiones regulares y las llaves de ejemplo solo en la pgTAP (dominios `ejemplo.test`). La llave se borra de `raw_user_meta_data` dentro del trigger y queda anotada en `privado.llaves_usos`. |

## 2. Hallazgos

### H1 (importante · coordinación migración ↔ despliegue, no es un bug del archivo)

El juego de la rama `claude/affectionate-mayer-q2tf9p` llama también, por RPC:
`rs_llave_estado`, `rs_mi_llave`, `rs_reclamar_llave` y `rs_mi_baneo`. Esas funciones
**no están** en la 11100000: viven en `20261211140000_llave_local.sql` (las tres primeras)
y en `20261211130000_baneo_temporal.sql` (`rs_mi_baneo`).

**Consecuencia:** si la dueña aplica **solo** la 11100000 y despliega el juego nuevo, el
registro con llave funciona pero el juego se queda sin las funciones de estado de llave y
baneo (errores de RPC al iniciar sesión). **Recomendación:** aplicar el lote en orden, con
backup antes: `11100000` → `113000` (baneo temporal) → `114000` (llave local) → `116000`
(cuenta «RS-ANTI-GUAS-CUEN» para las cuentas registradas antes de las llaves), y evaluar
`117000` (correo único normalizado) y `118000` (nombre único) en la misma pasada. Todas
dicen «NO SE APLICA SOLO» en su encabezado, salvo la 11100000, que es la base del lote.

### H2 (menor · pgTAP y el lote)

La pgTAP `llaves_acudientes.sql` excluye en S2 la función `rs_llave_estado_datos`
«la agrega 20261211140000». Esto hace que la prueba funcione tanto si se corre solo con la
11100000 (la función no existe y la exclusión sobra) como después del lote completo. Sin
problema; solo documentar que la prueba está pensada para ambos escenarios.

### H3 (observación · `USAGE` de anon en `privado`)

El `grant usage on schema privado to anon, authenticated, service_role` amplía quién puede
«ver» el esquema. Es necesario para que los envoltorios SECURITY INVOKER resuelvan las
funciones de `privado`, y es seguro porque: (a) las tres tablas nuevas están con RLS y sin
ningún permiso para `anon`/`authenticated`/`PUBLIC` (S3), (b) las funciones por omisión no
son ejecutables por anon (privilegios por omisión de la 134000), y (c) PostgREST no expone
el esquema. La nota de reversión al final del archivo ya incluye revocar ese USAGE.

### H4 (observación · registro a mano)

Con el trigger `rs_exigir_llave` activo, **toda** cuenta nueva necesita llave. Si la dueña
crea una cuenta a mano desde el panel, debe antes registrar ese correo en
`privado.correos_permitidos` (o crear la cuenta con la llave en los metadatos). Está
previsto en el diseño y en `docs/ACUDIENTES-Y-LLAVES.md`; se deja anotado porque es el
paso que con más facilidad se olvida el día del piloto.

### H5 (menor · dependencia de `extensions.gen_random_bytes`)

`privado.rs_crear_llaves` usa `extensions.gen_random_bytes` (pgcrypto). Está presente en
Supabase, pero la migración no tiene precondición explícita para esa extensión; si se
aplicara en un Postgres sin pgcrypto fallaría al crear la función (fallo visible, sin
daño). Aceptable tal como está.

### H6 (positivo · resistencia a fuerza bruta)

El endpoint público `rs_llave_valida` responde true/false sin límite de tasa, pero las
llaves tienen ~60 bits de entropía (12 caracteres de un alfabeto de 32 sin `0/O/1/I`),
el envoltorio rechaza entradas de más de 24 caracteres, y `rs_llave_sirve` es `stable`
(sin efectos). Adivinar una llave por ese endpoint no es viable.

### H7 (positivo · concurrencia y privacidad)

La llave se gasta dentro del trigger con `for update` (dos registros simultáneos no pueden
consumir el mismo uso), se elimina de los metadatos del usuario, y el panel del acudiente
nunca devuelve correos ni ids (la pgTAP A5 lo comprueba). El correo del acudiente se
guarda en `privado.acudientes` por diseño (necesario para el resumen semanal) y solo sale
de ahí por la función exclusiva de `service_role`.

## 3. Revisión de la prueba pgTAP (`supabase/tests/llaves_acudientes.sql`)

27 pruebas declaradas y 27 contadas: L1–L16 (llaves: validez, mayúsculas/espacios,
vencida, desactivada, inexistente, longitud, no gasta al consultar, trigger de registro,
llave gastada, sin llave en metadatos, registro de uso, un uso no se repite, dos usos,
correo permitido), A1–A8 (menores: acudiente obligatorio, guardado en minúsculas, token
inventado, panel con datos correctos, sin correos, autorización, resumen solo para
`service_role` y aciertos de la semana) y S1–S3 (seguridad del patrón). Assertions
correctas (`throws_ok` con `P0001` y `42501`, fixtures con dominios `ejemplo.test`,
rollback final).

## 4. Prueba pgTAP en Postgres local: no se pudo correr aquí

La tarea exige la pgTAP «en verde en un Postgres local». **En este entorno de trabajo no
hay Postgres, `psql`, ni Docker en ejecución** (y sin permisos para instalarlos), así que
no se pudo correr. Se pide a la dueña (o a Claude en su supervisión) correrla contra
Supabase local **antes de aplicar**:

```
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -X -v ON_ERROR_STOP=1 \
  -f supabase/tests/llaves_acudientes.sql
```

Resultado esperado: 27 pruebas, todas «ok». NUNCA contra producción. Como compensación se
hizo la revisión estática completa de la sección 1 y los hallazgos de la sección 2.

## 5. Conclusión

- **Apta para aplicar** tras el backup, junto con el lote 113000/114000/116000 (+117000 y
  118000 si se decide) por el hallazgo H1.
- No se requiere migración de corrección: los 5 puntos pedidos pasan y los hallazgos son
  de coordinación u observaciones menores.
