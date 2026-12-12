# M13 — Revisión de `20261211150000_push_cinco_avisos.sql`

Fecha: 12 de diciembre de 2026. Revisión completa de la migración (96 líneas) y de sus
interacciones con `20261203100000_push_franjas.sql` (la versión anterior de tres franjas).
**Sin aplicar nada:** prohibido ejecutar SQL remoto; lo aplica la dueña con backup previo.

## Puntos pedidos en el plan

| Punto | Resultado |
|---|---|
| Idempotencia | **OK.** `create or replace function`; reprograma con desagendado previo de los 8 nombres conocidos (incluye los jobs de pruebas viejas `rs-push-alba`, `rs-push-recreo`, `rs-push-cierre`) y luego agenda los 5 definitivos. Puede ejecutarse varias veces sin duplicar jobs. |
| `set search_path = ''` en toda función `SECURITY DEFINER` | **NO CUMPLE (H1, con corrección).** Usa `public, vault, extensions`, heredado de la `20261203100000`. Corrección entregada: `20261212100000_push_franja_search_path.sql`. |
| Que no quede ninguna función definer en `public` | **Observación (H2), no bloqueante.** `public.rs_push_franja` es definer y vive en `public`, pero **no es nueva**: reemplaza a la de la `20261203100000` (mismo nombre y firma). EXECUTE está revocado a `public`, `anon` y `authenticated`; solo el dueño (que es quien agenda el cron) puede ejecutarla. Migrarla a `privado` exigiría reescribir los comandos de los 5 jobs del cron; se deja como recomendación futura. |
| Sin correos ni secretos | **OK.** La llave de servicio se lee del Vault en tiempo de ejecución (`vault.decrypted_secrets`, nombre `rs_service_role`); nunca aparece en el archivo. El archivo contiene la URL pública del proyecto (la misma que usa el navegador), que no es un secreto. No hay correos. |

## Hallazgos

- **H1 — `search_path` no vacía en la función definer (corregido).** Riesgo real bajo: el cuerpo
  califica todo (`vault.decrypted_secrets`, `net.http_post`) y `pg_catalog` se busca siempre
  primero, así que `jsonb_build_object` resuelve bien. Pero rompe la convención M10/M11 del
  proyecto y deja superficie abierta si alguien edita el cuerpo después sin calificar nombres.
  **Corrección:** `20261212100000_push_franja_search_path.sql`, que solo hace
  `alter function ... set search_path = ''` (no duplica el cuerpo, es idempotente) con su bloque
  `-- VERIFICACION` (existencia, search_path vacía, sigue siendo definer, anon/authenticated sin
  EXECUTE).
- **H2 — definer en `public`:** ver tabla; preexistente y con EXECUTE revocado. Alternativa
  futura: mover el cuerpo a `privado.rs_push_franja_datos()` con envoltorio invoker, tocando los
  comandos del cron.
- **H3 — orden de despliegue:** el encabezado de la migración ya lo documenta: desplegar primero
  la Edge Function `enviar-push` (con `reglas.js` de 5 franjas). Si la migración se aplica antes,
  las franjas nuevas responden «Franja no valida» y no envían nada, sin romper las tres franjas
  viejas: degradación amable.
- **H4 — silencio si falta el secreto:** si `rs_service_role` no está en el Vault, la función
  retorna sin error para no tumbar el cron. Correcto para la estabilidad del cron, pero dificulta
  el diagnóstico (un fallo de envío se ve solo en los logs de la Edge Function). Anotado.
- **H5 — verificación estricta:** el bloque `-- VERIFICACION` exige exactamente los 5 jobs
  activos con sus horarios y que no sobre ningún `rs-push-*`; si la dueña tuviera otro job
  `rs-push-*` fuera de los 8 conocidos, la migración fallará a propósito y lo visibilizará.
- **H6 (positivo):** whitelist de franjas (rechaza cualquier otra), timeout de 30 s en
  `net.http_post`, y las reglas anti-hostigamiento siguen viviendo en
  `supabase/functions/enviar-push/reglas.js`, no en SQL.

## Sobre la prueba pgTAP

- La migración `115000` no tiene prueba pgTAP propia y no se entregó una nueva para ella:
  requiere `pg_cron`, `pg_net` y el Vault, que no están en un Postgres pgTAP corriente. Lo
  verificable sin esas extensiones (atributos y privilegios de la función) quedó cubierto por la
  prueba de la corrección.
- **Entregada:** `supabase/tests/push_franja_search_path.sql` (8 casos): crea la función con el
  cuerpo de la `115000`, comprueba el hallazgo H1 antes de la corrección, aplica el `alter` y
  verifica el resultado (definer, search_path vacía, anon y authenticated sin EXECUTE), con
  rollback final. No requiere `pg_cron`/`pg_net`/Vault.
- **Por qué no se pudo correr aquí:** este entorno no tiene Postgres/psql ni Docker activo
  (mismo motivo anotado en M11). Debe correrse en Supabase local antes de aplicar.

## Conclusión

La migración `20261211150000` es **apta para aplicar** una vez desplegada la Edge Function
`enviar-push` con las 5 franjas, con backup previo, seguida de la corrección
`20261212100000_push_franja_search_path.sql`. No se necesita nada más. La dueña decide cuándo;
desde aquí no se ejecutó SQL remoto ni se desplegó función alguna.
