# BACKUP — Procedimiento de respaldo y restauración

Este proyecto corre Supabase en **plan Free**: no hay backups automáticos
ni point-in-time recovery. El respaldo es responsabilidad de la persona
dueña y es **obligatorio antes de aplicar cualquier migración en
producción** (regla 1 del plan de agentes: nadie aplica SQL remoto sin
backup previo y autorización).

Este documento define qué respaldar, cómo, dónde guardarlo y cómo
verificar que una restauración funcionó. Extiende la convención ya usada
en `supabase/respaldos/` (volcados de estructura por SQL Editor).

---

## 1. Qué se respalda (3 piezas)

| Pieza | Contenido | Frecuencia | Dónde se guarda |
|---|---|---|---|
| A. Roles | `GRANT`/`REVOKE` de roles del sistema | Antes de cada migración | Máquina local de la dueña |
| B. Esquema | Tablas, funciones, políticas RLS, triggers, índices, jobs de cron | Antes de cada migración | Máquina local + copia de estructura sin datos en `supabase/respaldos/` |
| C. Datos | Filas de todas las tablas del esquema `public` | Antes de cada migración y cada vez que se aplique | **Máquina local de la dueña únicamente** |

**Regla de seguridad:** los volcados de datos (C) contienen correos e
identificadores de usuarios reales. **Nunca se suben al repositorio** (la
regla 3 del plan prohíbe secretos y correos en archivos). Solo la pieza B
«estructura sin datos» puede vivir en el repo, con el nombre de fecha
usado hasta ahora: `supabase/respaldos/AAAA-MM-DD-antes-de-<cambio>.sql`.

---

## 2. Cómo respaldar (CLI de Supabase)

Requisitos: Supabase CLI instalada y `docker` funcionando (la CLI usa
Docker para la base local). La cadena de conexión remota sale del
Dashboard de Supabase: Project Settings → Database → Connection string
(session pooler). **No escribir esa cadena en ningún archivo del repo.**

Desde la raíz del repositorio:

```bash
# 0. Variables de sesión (ejemplos; usar las reales en la terminal)
export SUPABASE_DB_URL="postgresql://postgres:CLAVE@db.PROYECTO.supabase.co:5432/postgres"

# 1. Roles (piezas GRANT/REVOKE del sistema)
supabase db dump --db-url "$SUPABASE_DB_URL" --role-only -f respaldo-roles.sql

# 2. Esquema completo (tablas, funciones, RLS, triggers, cron)
supabase db dump --db-url "$SUPABASE_DB_URL" -f respaldo-esquema.sql

# 3. Datos del esquema public (formato COPY: restaura rápido)
supabase db dump --db-url "$SUPABASE_DB_URL" --data --use-copy -f respaldo-datos.sql
```

Alternativa sin CLI (la que se ha usado hasta ahora, documentada en
`supabase/respaldos/`): desde el SQL Editor del Dashboard guardar
estructura con `pg_get_functiondef`, `pg_policies`, `pg_get_triggerdef`,
`pg_indexes` y exportar cada tabla como CSV. Sigue siendo válida como
plan B si la CLI no está disponible.

**Dónde guardarlo:** los tres archivos van a una carpeta local FUERA del
repositorio (por ejemplo `~/respaldos-reto-saber/2026-12-04/`) y, si se
quiere copia externa, a un almacenamiento personal cifrado de la dueña.
Al repo solo se copia el esquema «sin datos» con el encabezado de fecha y
propósito, siguiendo el formato de los archivos existentes en
`supabase/respaldos/`.

---

## 3. Cómo restaurar en una base local

El objetivo de una restauración local es **ensayar la recuperación y/o
probar una migración sobre datos reales sin tocar producción**.

```bash
# 1. Levantar la base local de Supabase
supabase start                     # la base local queda en el puerto 54322

# 2. Partir del esquema del repo (secuencia de migraciones validada)
supabase db reset                  # aplica migrations/ en orden sobre base limpia

# 3. Si se quiere el estado EXACTO de producción (en vez de migraciones):
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  -v ON_ERROR_STOP=1 -f respaldo-roles.sql
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  -v ON_ERROR_STOP=1 -f respaldo-esquema.sql
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  -v ON_ERROR_STOP=1 -f respaldo-datos.sql

# 4. Verificar (ver sección 4) ANTES de ejecutar nada más.
```

Notas:

- `supabase db reset` reconstruye desde `supabase/migrations/`; es la vía
  preferida para probar migraciones nuevas. Restaurar los tres volcados
  es la vía para reproducir el estado exacto de producción (incluye lo
  que se aplicó a mano por SQL Editor).
- Si un volcado falla a mitad de camino, la base local queda a medias:
  repetir `supabase db reset` y corregir la causa antes de reintentar.
  `ON_ERROR_STOP=1` evita continuar sobre errores silenciosos.
- La restauración local nunca escribe en producción: usa `127.0.0.1:54322`
  y credenciales locales, no la cadena del proyecto.

## 3b. Cómo restaurar en producción (solo la dueña)

Si producción se rompe, el orden es:

1. Detener cambios: no aplicar migraciones ni SQL a mano.
2. En el SQL Editor del Dashboard, restaurar la estructura del respaldo
   más reciente (`respaldo-esquema.sql` o el archivo de
   `supabase/respaldos/` correspondiente al estado bueno conocido).
3. Restaurar datos con `respaldo-datos.sql` (vía SQL Editor por lotes o
   desde `psql` contra la cadena de sesión del proyecto).
4. Correr las verificaciones de la sección 4 contra producción.
5. Volver a aplicar, una por una y con verificación, solo las migraciones
   legítimas que vinieron después del respaldo.

---

## 4. Cómo verificar una restauración

Después de restaurar (local o producción), comprobar como mínimo:

```sql
-- 1. Las tablas existen y tienen filas
select 'perfiles' t, count(*) from public.perfiles
union all select 'progreso', count(*) from public.progreso
union all select 'push_subs', count(*) from public.push_subs;

-- 2. Los usuarios de auth siguen ahí
select count(*) from auth.users;

-- 3. RLS activa en todas las tablas del esquema public
select tablename from pg_tables
where schemaname = 'public' and rowsecurity = false;
-- Resultado esperado: 0 filas

-- 4. Las funciones clave responden (con la sesión de un usuario real
--    desde el juego: iniciar sesion y abrir la liga y el perfil)

-- 5. Los jobs de cron siguen programados
select jobname, schedule from cron.job;
```

Y la verificación funcional final siempre es con el juego: iniciar
sesión, jugar un bloque, mirar la liga y confirmar que el progreso y el
XP coinciden con lo esperado.

---

## 5. Estado de la prueba de este procedimiento

- La ruta con la CLI (secciones 2 y 3) requiere la CLI de Supabase y Docker
  en el computador de la duena; no se ha ejecutado.
- **La ruta sin instalar nada (seccion 6) se probo completa el 10-dic-2026**
  en Postgres local, y es la recomendada con el plan gratuito.

---

## 6. Respaldo y recuperacion sin instalar nada (plan gratuito)

### 6.1 Guardar los datos (2 minutos, solo lectura)

1. Supabase > SQL Editor > New query > pegar `supabase/respaldos/exportar-datos.sql` > Run.
2. Copiar la celda `respaldo` completa y guardarla en el computador de la
   duena como `respaldo-reto-saber-AAAA-MM-DD.json`, fuera del repositorio.
   Contiene correos y claves cifradas: no subirla a GitHub, ni a un chat, ni
   a un correo.
3. Hacerlo antes de cada migracion y, durante el piloto, una vez por semana.

### 6.2 Recuperar

1. Estructura: en una base nueva, aplicar en orden todos los archivos de
   `supabase/migrations/` (con `20261210150000` la base queda igual a
   produccion; ver 6.3).
2. Datos: `supabase/respaldos/restaurar-datos.sql` con el respaldo pegado
   donde dice `PEGAR_AQUI_EL_RESPALDO`. Solo agrega lo que falta, va en una
   transaccion, apaga las guardias de `perfiles` solo durante la carga y al
   final comprueba tabla por tabla; si falta algo, no guarda nada.

### 6.3 Ensayo del 10-dic-2026 (Postgres 16 local con pg_cron)

- **Estructura:** las 19 migraciones se aplican sin errores sobre una base
  vacia (con roles, `auth` y `vault` simulados). Se comparo una huella de
  tablas, columnas, funciones (cuerpo, definer, search_path y EXECUTE),
  politicas, triggers, restricciones, privilegios y tareas de cron contra
  produccion (consulta de solo lectura):
  - antes de `20261210150000` aparecieron estas diferencias: el nombre de
    `perfiles.creado_en`, el tipo u obligatoriedad de otras 5 columnas, el
    EXECUTE de 4 funciones de trigger y el cuerpo de `handle_new_user`;
  - despues, la huella es igual salvo `handle_new_user` (la correccion de
    seguridad, pendiente de aplicar) y `rls_auto_enable` (funcion propia de
    Supabase, no del proyecto). Los cuerpos de las senales solo difieren en
    los comentarios.
  - Las 7 pruebas pgTAP de `supabase/tests/` pasan sobre esa base (134 casos).
- **Datos:** con datos inventados (3 cuentas con identidades, perfiles con
  plan desarrollador y puntos por encima del tope, progreso, push, duelo,
  tarea, operaciones de puntos y auditoria) se exporto con
  `exportar-datos.sql`, se borro todo, se restauro con `restaurar-datos.sql`
  y las 10 tablas quedaron identicas byte a byte (huella md5 por tabla).
  Repetir la restauracion no duplica nada; las guardias de `perfiles` quedan
  encendidas; un texto que no es un respaldo se rechaza sin guardar nada.
- **Produccion:** `exportar-datos.sql` se valido con `EXPLAIN` (sin leer
  datos) y las columnas de `auth.users` y `auth.identities` que usa la
  restauracion existen.

### 6.4 Lo que falta para cerrar H3

Cumplida el 10-dic-2026: la duena guardo su primer respaldo real (6.1) y aplico
`20261210150000`.
