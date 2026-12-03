# Reto 5aber · Cinco Puntos

Juego de práctica para las pruebas **Saber 11, Saber Pro y TyT**, con lecciones, simulacros,
duelos, misiones diarias, insignias, ligas y más. Este repositorio adapta el clásico
demo de un solo archivo a una arquitectura moderna lista para desplegar:

- **React + Vite** — envoltura con inicio de sesión y sincronización de progreso.
- **Vercel** — despliegue estático con `vercel.json` (SPA rewrites + cabeceras no-cache).
- **Supabase** — autenticación y guardado del progreso en la nube (RLS por usuario).
- **PWA** — instalable y con respaldo sin conexión (`service worker`).

## Estructura

```
├── index.html                  # raíz de la app React
├── src/                        # App, Login, Game (iframe) y supabase
├── public/
│   ├── juego/Reto-Saber.html       # el juego completo (archivo único, con puente v19)
│   ├── icon.svg · manifest.webmanifest · sw.js
├── demo-html/                  # historial del demo (versión anterior incluida) + LEEME
│   └── historial/              # 7 prototipos congelados (repos históricos)
├── base-de-datos/              # generador y herramientas SQLite del banco de preguntas
│   └── contenido/              # preguntas originales del equipo + plantilla de autoría
├── supabase/                   # SQL: schema.sql (juego HTML) y progreso.sql/ligas.sql (variante React)
├── pwa/                        # copia de apoyo del service worker e icono
├── piloto/                     # material del piloto con docentes
├── docs/
│   ├── ARQUITECTURA.md
│   └── planeacion/             # IDEAS, TAREAS, DECISIONES, PROYECTO, REVISION-MATERIALES
├── marketing/                  # textos para redes sociales
└── .github/workflows/banco.yml # CI: valida el banco y genera con el contenido original
```

## Guia operativa (fuente de verdad)

**Aplicacion publicada:** el juego HTML unico `public/juego/Reto-Saber.html` (mas `landing.html`, `sw.js`, manifest, icono y `banco-rs68.js`, todo dentro de `public/`). Vercel lo publica tal cual: `buildCommand: "true"` (sin build) y `outputDirectory: "public"`, con las reescrituras de `vercel.json` (la raiz sirve `landing.html`). La variante **React** (`src/`, compila a `dist/`) es laboratorio interno: CI verifica que compile, pero **no se publica**. Las pruebas E2E sirven `public/` con `tools/servidor-e2e.cjs` imitando las reescrituras de Vercel, o sea que prueban exactamente el artefacto desplegado. No migrar la raiz a `dist/` sin una decision explicita.

**Scripts SQL por variante (no mezclar):**

| Variante | SQL versionado | Orden y alcance |
|---|---|---|
| Juego HTML (la publicada) | `supabase/schema.sql` (19 secciones idempotentes) | Esquema completo; no confundir con el baseline de `supabase/migrations/`. |
| Juego HTML (migraciones puntuales heredadas) | `supabase/migraciones/*.sql` | Scripts por seccion para instalaciones que ya tenian aplicada la version anterior del schema. Esta carpeta no es el historial de Supabase CLI. |
| Juego HTML (historial de Supabase CLI) | `supabase/migrations/*.sql`: baseline M1 `20261130130000_base_produccion.sql`; M3: `20261130131000_seccion15_push_racha.sql`, `20261130132000_seccion16_purga.sql` y `20261130133000_seccion17_tope_desarrollador.sql`; M4 `20261130134000_endurecer_helpers.sql`; M5 `20261130135000_rendimiento_rls.sql`; ligas M2 `20261130136000_liga_publica.sql`; puntos del servidor M6 `20261130137000_puntos_servidor.sql` (NO aplicar: su contenido ya vive en produccion via hotfix, ver `supabase/README.md`); `20261130141000_fix_guardia_plan_contexto.sql`; `20261130142000_revoke_execute_funciones.sql`; `20261203100000_push_franjas.sql`; `20261203110000_demo_control.sql` | El baseline solo crea una base vacia; no ejecutarlo sobre una base existente. Las migraciones incrementales siguen el orden de sus timestamps. La vista de M2 esta en reemplazo por la funcion `rs_liga()` (M9, en revision): estado en `supabase/README.md`. |
| Variante React (laboratorio) | `supabase/progreso.sql`, luego `supabase/ligas.sql`; `esquema-inicial.sql` opcional | En ese orden; son scripts de esta variante, no del juego HTML. `ligas.sql` ya sigue el diseno de M9 (funcion `rs_liga()` sobre `privado.rs_liga_datos()`, sin vista); el juego publicado usa la vista de M2 hasta que se aplique la migracion M9. |

**Estado de produccion:** el registro detallado y fechado vive en `supabase/README.md` (seccion «Estado de produccion»; esa seccion manda). Resumen verificado: el hotfix `supabase/hotfix/20261130_guardia_y_puntos.sql` (2026-11-30) esta aplicado (`rs_guardia_perfiles` decide por `auth.role()`, `rs_ops_puntos` y `rs_registrar_puntos`), su reversa probada esta en `supabase/hotfix/20261130_guardia_y_puntos_REVERSA.sql`, y las migraciones 131-136, 141000 y 142000 estan aplicadas y verificadas (fechas de la lectura del 2 de diciembre de 2026); `20261203100000_push_franjas.sql` y `20261203110000_demo_control.sql` constan como aplicadas segun el plan del 3 de diciembre de 2026, con fecha pendiente de confirmar por la duena. Nunca se marca aplicado por inferencia: un PR fusionado no prueba ejecucion remota. Para aplicar cualquier migracion pendiente, seguir el orden de timestamps con copia previa (`supabase db dump`), porque el plan Free no tiene backups en el panel. `supabase db reset` en CI reconstruye una base efimera y solo valida el esquema y la secuencia alli; no acredita el estado de produccion.

**Variables por entorno (solo nombres, nunca valores en el repo):**

| Donde | Variable | Nota |
|---|---|---|
| Juego HTML | `window.RS_NUBE` (bloque b10) | URL + anon key; la anon key es publica por diseno, la proteccion es la RLS |
| Variante React | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Solo build del laboratorio |
| Edge Functions | `VAPID_PUBLICA`, `VAPID_PRIVADA`, `VAPID_ASUNTO`, `SUPABASE_SERVICE_ROLE_KEY` | Secretos de Supabase, jamas en el cliente |
| Cron (seccion 15) | Vault: secreto `rs_service_role` | La lee `rs_push_racha()` |

**Claves y secretos:** la `service_role` solo existe como secreto de servidor (Edge Function o Vault). Si alguna vez aparece en un archivo o en el historial, no usarla: reportar redactado y rotarla de inmediato.

**Service worker y cache:** `public/sw.js` usa cache-first para recursos y network-first para navegaciones; el nombre `CACHE_NAME` (hoy `rscp-v51`) es el mecanismo de invalidacion: se sube el numero al cambiar el sw o para forzar que los dispositivos reciban la version nueva (el usuario recarga una vez). No hay hashing por asset: la version es manual y a proposito.

**Backups y rollback:** backups de Supabase desde el panel (Database > Backups) antes de ejecutar migraciones; rollback de despliegue desde el dashboard de Vercel (Deployments > Promover anterior); copia byte-identica de cada version reemplazada en el repo `reto-saber-prototipos` (`versiones/` + `demo-actual/`).

**Tamanos:** el banco externo `banco-rs68.js` pesa ~734 KB sin comprimir (10.003 preguntas); se sirve con gzip/brotli de Vercel. Si el peso en moviles modestos se vuelve un problema, el siguiente paso es cargarlo por area bajo demanda (pendiente de decision).

**Licencias:** el repositorio y el juego no contienen preguntas del Icfes. El material de referencia (`docs/material-oficial/`, 137 preguntas) y el módulo v56 (78 preguntas) se retiraron en diciembre de 2026 tras una auditoría de originalidad (ver `contenido/banco-original/`); `docs/investigacion/` solo conserva un inventario de títulos y enlaces. El banco del juego (10.003 preguntas de plantillas, 585 de lecciones y 840 del banco original) es contenido original del equipo. Esta guia no declara aprobacion legal: toda redistribucion o monetizacion requiere revision juridica humana.

**Historial de versiones:** se mantiene en este README (secciones vNN) y se cruza con `versiones/indice.txt` del repo `reto-saber-prototipos` (convencion de archivo). No se mueve a un changelog separado para no romper esa convencion.

## Modo local vs. modo nube

| | Modo local (sin configurar) | Modo nube (con Supabase) |
|---|---|---|
| Entrar | Sin cuenta, directo a jugar | Correo + contraseña (Supabase Auth) |
| Progreso | `localStorage` de este navegador | Tabla `progreso` + respaldo local |
| Instalación | Cero pasos | `supabase/progreso.sql` + `demo-html/actualizar_nube.py` |

### Cómo conectar el celular a la nube

En el celular, abre el juego y ve a **Perfil → Progreso → Cerrar sesión** y luego **Entrar**. Inicia sesión con el mismo
correo y contraseña que usas en el computador; **no crees una cuenta nueva**. Así se vincula y
sincroniza tu progreso.

## Desarrollo

La app publicada es **el demo de archivo único, sin React** (v27). Para verla en local no hace falta instalar nada:

```bash
# opción 1: abrir directo
doble clic en public/juego/Reto-Saber.html

# opción 2: servidor local
python3 -m http.server 8000 --directory public
# → http://localhost:8000/juego/Reto-Saber.html
```

Los `src/` y `package.json` conservan la **variante React** (opcional, ver más abajo); el despliegue por defecto NO la usa.

### Pruebas E2E

Las pruebas Playwright sirven el artefacto de `public/` con `tools/servidor-e2e.cjs`:

```bash
npm run e2e
```

Por defecto se ejecutan sin nube: el servidor vacía la configuración `RS_NUBE` del juego servido, así que las pruebas usan datos locales y no crean cuentas remotas ni envían solicitudes a Supabase. Solo para probar deliberadamente una configuración de nube aislada, se puede conservar la configuración con `E2E_NUBE=1`:

```bash
# Bash
E2E_NUBE=1 npm run e2e

# PowerShell
$env:E2E_NUBE = '1'
npm run e2e
Remove-Item Env:E2E_NUBE
```

Con esa opción las pruebas pueden comunicarse con el proyecto configurado; no usar credenciales de producción.

### Pruebas unitarias y de vulnerabilidades (v99)

```bash
npm test                 # todo lo rápido: banco, bloques, unitarias, seguridad y demo al día
npm run test:unit        # node --test tests/unit/*.test.cjs
npm run test:seguridad   # tests/seguridad.cjs + npm audit
```

- **Unitarias** (`tests/unit/`): funciones puras del juego extraídas del HTML (escape de HTML,
  fechas, barajado, contraseñas con PBKDF2), el generador y las reglas de la demo, la copia
  portable y el servidor E2E (incluido el intento de leer archivos fuera de `public/`).
- **Vulnerabilidades** (`tests/seguridad.cjs`): secretos en el repositorio (claves privadas,
  service role, tokens), que el cliente solo use la clave publicable y no lleve correos
  personales ni `eval`, la CSP y las demás cabeceras de `vercel.json`, que toda función
  `SECURITY DEFINER` fije `search_path`, que toda tabla tenga RLS y que `anon` no pueda
  escribir, y las reglas de autorización de `enviar-push`. Además, `npm audit`.
- **E2E de seguridad** (`tests/e2e/xss.spec.js`): un nombre de usuario con HTML y JavaScript no
  se ejecuta en ninguna pantalla, ni en el juego ni en la demo.

El flujo **Calidad y seguridad** (`.github/workflows/calidad-seguridad.yml`) corre todo esto en
cada push y PR y cada noche a las 4:17 a. m. Si la corrida nocturna falla, abre o actualiza un
issue con la etiqueta `alerta-ci`.

## Versión de demostración (v99)

`/juego/demo.html` es el mismo juego, limitado para mostrarlo a colegios o probadores:

- Sin cuentas en la nube: todo queda en el dispositivo y con claves propias
  (`retosaberdemo.*`), sin mezclarse con el progreso del juego real.
- Solo lecciones: las primeras de cada área, sin cuentos, simulacro, duelos, ficha, nube ni avisos.
- Un aviso fijo arriba: "Demostración · N lecciones por área · hasta el <fecha>".
- No se instala como app ni aparece en buscadores.

**Cómo se controla (dueña):** en Supabase, **Table Editor → `demo_control`** (una sola fila):

| Columna | Qué hace |
|---|---|
| `activa` | `false` cierra la demo en todos los equipos (se comprueba al abrir y cada 30 min) |
| `vence` | Último día de uso |
| `lecciones` | Lecciones por área, de 1 a 5 |
| `mensaje` | Texto que se muestra cuando la demo está cerrada |

Además, el archivo trae un tope fijo (31 de marzo de 2027) que el interruptor no puede ampliar.
Sin internet, la demo usa la última respuesta durante 72 horas como máximo; la primera vez
necesita conexión. Requiere aplicar `supabase/migrations/20261203110000_demo_control.sql`;
mientras no esté aplicada, la demo queda cerrada.

La demo se genera desde el juego: `node tools/sincronizar-copias.cjs` (o `npm run demo`). No se
edita a mano; la CI falla si queda desactualizada. Los límites y el tope están en
`tools/generar-demo.cjs` y el comportamiento en `tools/demo/modulo.js`.

## Nube sin React (v27): Supabase dentro del demo

Opcional. Sin configurar, el juego es 100% local (como siempre). Para activar el **modo nube**:

1. Crea el proyecto en [supabase.com](https://supabase.com) y ejecuta `supabase/progreso.sql` en el SQL Editor (tablas `perfiles` y `progreso` con RLS).
2. En **Authentication → Providers → Email**: habilitado. Y desactiva «Confirm email» para que el alta desde el juego no exija verificar el correo.
3. Copia **Project URL** y la clave **anon** (Settings → API).
4. Escribe esas credenciales dentro del demo:
   ```bash
   python3 demo-html/actualizar_nube.py --url https://xxxx.supabase.co --clave eyJ...
   ```
   (edita las 3 copias del demo; `--limpiar` vuelve al modo local).
5. Ya en el juego: al crear la cuenta o entrar, v27 registra/valida en Supabase Auth y sincroniza el progreso (`progreso.datos`) cada 30 s, al ocultar la pestaña y al cerrar.
6. **Otro dispositivo**: con la misma URL/clave, entra con ese correo y contraseña → recupera su progreso. Lo mismo vale para el código de traspaso (v22) y la clave guardada (v23): mismo correo + contraseña.

### Panel de nube en el Perfil (v28)

El área de **Perfil** incluye la tarjeta «Nube (Supabase)» con el estado real de la sincronización (conectado / sin sesión / modo local) y dos botones manuales:

- **Subir ahora**: envía inmediatamente tu progreso a la nube (upsert en `progreso` + `perfiles`), sin esperar el ciclo automático de 30 s.
- **Bajar de la nube**: pide tu progreso guardado y lo fusiona (gana el mayor XP); solo recarga si algo cambió.

Para depuración desde consola: `window.RS27.estado()` y también `window.RS27.subir()` / `window.RS27.bajar()` / `window.RS27.salir()`.

### Cuenta regresiva para el examen (v29)

Camino incluye la tarjeta «Mi examen»: guardas la fecha de tu citación (el ICFES publica fechas oficiales) y ves los días restantes con una sugerencia de estudio. La fecha vive en tu usuario, así que se sincroniza con la nube como el resto del progreso.

### Pulido visual (v30)

Estética sin cambios de lógica: transiciones suaves en tarjetas, chips, opciones y barra de progreso; micro-animación al acertar; estados `:focus-visible` para navegación por teclado; sombras sutiles en tarjetas y barra inferior. Todo respeta `prefers-reduced-motion` (si tu sistema pide menos movimiento, no se anima nada).

### Seguridad y privacidad (v31)

- **Content-Security-Policy** en el HTML: limita scripts al propio origen + CDN oficial (`https://cdn.jsdelivr.net`), conexiones solo a tu proyecto Supabase, y bloquea objetos/frames externos.
- **Opt-out de «recordar mi contraseña»**: casilla visible en el formulario de entrada/creación (marcada por defecto para no cambiar la comodidad actual). Si la desmarcas, la clave no quedará guardada en ese dispositivo.
- **Tarjeta «Privacidad, fuentes y legal»** en el Perfil: donde viven tus datos (dispositivo local + tu propia base Supabase), ausencia de rastreadores, atribución al ICFES y aviso de no afiliación.
- **«Olvidar este dispositivo»**: borra la contraseña recordada y cierra la sesión de nube en ese dispositivo, sin tocar tu progreso local.

> Nota de seguridad: esta es una herramienta de estudio sin datos sensibles. No insertes contraseñas que uses en servicios reales.

### Cambiar contraseña (v32)

En **Perfil → Cambiar contraseña**: valida tu clave actual, actualiza el hash local y la clave recordada, y si tienes sesión de nube la cambia también en Supabase Auth (`auth.updateUser`). Punto único de verdad para la misma cuenta en todos los dispositivos.

La conexión usa la clave anon (pública por diseño); la protección real son las políticas RLS del SQL del punto 1. Sin red, el script de Supabase no carga y el juego queda local, sin errores.

## Despliegue en Vercel (estático, sin React)

1. Fusiona el PR a `main` y entra a [vercel.com/new](https://vercel.com/new).
2. `Sign in with GitHub` → **Import** el repo `Tonystank2010/reto-saber-cincopuntos`.
3. La configuración sales de `vercel.json`: sin build real, sirve la carpeta **`public/`** y la ruta `/` abre el juego. Variables de entorno: **ninguna necesaria** (las credenciales del modo nube van dentro del HTML con `actualizar_nube.py`, paso 4 del modo nube).
4. `Deploy`. La app queda en `https://<proyecto>.vercel.app` y el juego directo en `/juego/Reto-Saber.html` (la ruta antigua `/demo/Reto-Saber-Demo.html` redirige a la nueva).
5. Cada `git push` a `main` redespliega solo. Las URLs de vista previa aparecen en cada PR.

### Variante React (opcional)

`src/` mantiene la envoltura React con Supabase (puente v19). Para desplegar esa variante cambia `vercel.json`:
```json
{ "buildCommand": "npm run build", "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [ ... los mismos de arriba ... ] }
```
y define `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` en *Environment Variables* (mismo `progreso.sql`; no hace falta `actualizar_nube.py`).

## El juego (demo de archivo único)

`public/juego/Reto-Saber.html` funciona también **solo y sin servidor** (ábrelo directo
en el navegador). El «puente v19» al final del archivo solo se activa dentro de un iframe
de la app: sincroniza el progreso con Supabase y nunca altera el juego como tal.
El módulo «v20» corrige un defecto de la v18: la tarjeta **★ Preguntas marcadas**
(estaba definida pero no se montaba en el Perfil) ahora aparece con sus notas y
«Practicar marcadas» funcionando.

## Banco rotativo de 10.000 preguntas (v21)

El módulo «v21» aumenta la práctica a un banco de **10.000 preguntas** que rotan
**sin repetirse** cada vez que se entra a una lección, se repite, se hace un
simulacro, diagnóstico, repaso o duelo. Distribución por área:

| Área | Cuota |
|---|---|
| Matemáticas | 2200 |
| Razonamiento Cuantitativo | 2200 |
| Ciencias Naturales | 2164 |
| Sociales y Ciudadanas | 1000 |
| Lectura Crítica | 900 |
| Inglés | 936 |
| Comunicación Escrita | 600 |
| **Total** | **10.000** |

- Cada usuario/área lleva un ciclo sembrado (`u.b10k[area]={s,p}`) con PRNG
  determinista (mulberry32): preguntas nuevas hasta agotar el ciclo; al agotarlo,
  se vuelve a sembrar (mezcla nueva).
- Las áreas textuales (Sociales, Lectura Crítica, Inglés, Comunicación Escrita)
  están dimensionadas exactamente a su espacio único; las numéricas usan
  familias paramétricas verificadas sin colisiones (test de 10.000 enunciados
  únicos, 0 repetidos).
- Las preguntas fijas del banco original (`saber11`/`saberPro`) se intercalan en
  el ciclo (≈20 %) y también rotan sin repetirse dentro de él.
- Toda pregunta generada lleva el marcado
  «Generada por la aplicación como práctica · no oficial».

Más detalles en `docs/ARQUITECTURA.md` y en `docs/planeacion/`.

## Traspasar progreso con un código (v22)

Además del respaldo por archivo (Descargar mi copia / Cargar una copia), el Perfil
incluye **«Traspasar progreso con un código»**: el método práctico para llevar tu
progreso a otro dispositivo o navegador.

1. **Generar mi código** — produce un código `RS1.<cuerpo>.<verificación>` que comprime la cuenta completa (progreso, racha, insignias, errores para repasar y ajustes) con un algoritmo LZW incorporado + verificación de integridad. En cuentas normales mide menos de ~1.000 caracteres.
2. **Copiar código** o **Copiar enlace** — el enlace lleva `#rstr=<código>`, listo para mandar por WhatsApp o correo.
3. En el otro dispositivo: pegar el código en Perfil → *Aplicar el código*, o simplemente abrir el enlace y confirmar. La app valida y muestra el mismo aviso que el archivo de copia.

Nota de privacidad: el código contiene el correo y el progreso — se recomienda
mandarlo solo a uno mismo. Se comporta como la copia por archivo, con las mismas
validaciones (estructura, campos numéricos, sanitización del repaso). Si el
progreso es demasiado grande para un código, la app sugiere usar el archivo.

## Recordar contraseña y sesión en otro dispositivo (v23)

- Al crear tu cuenta o entrar, tu contraseña queda **guardada solo en este dispositivo**: en la pantalla «Entrar» verás el botón **«Entrar como …»** para no volver a escribirla, y «Olvidar contraseña guardada» para borrarla.
- La contraseña **nunca viaja**: ni en el código de traspaso (v22), ni en la copia por archivo, ni por el puente.
- Para usar la **misma contraseña en otro dispositivo**: allí aplica primero tu código de traspaso (Perfil → «Generar mi código»); la cuenta llega con su hash y ese correo + esa contraseña entran normalmente.

## Tecla Enter (v24)

- En la pantalla de entrar/crear cuenta, la tecla **Enter** envía el formulario (con anti-doble-envío de 0,8 s; Shift/Ctrl+Enter no envían).
- En el textarea del código de traspaso, **Ctrl/Cmd + Enter** aplica el código.

## Descargar el juego y ejecutarlo sin navegador (v25 + desktop)

**Opción 1 · archivo único (recomendado):**
- En el juego: **Perfil → «Descargar el juego» → «Descargar el juego (un solo archivo)»**.
- Descarga `Reto-Saber.html` (~1,1 MB). Se abre con **doble clic**, sin internet; el progreso se guarda en el navegador del archivo (en Chromium/Edge, cada archivo local comparte almacenamiento; en Firefox, por ruta).
- Alternativa sin abrir el juego: descargar el archivo directamente desde la [app en línea](https://reto-5aber.vercel.app/juego/Reto-Saber.html) (Ctrl/Cmd+S o botón derecho → Guardar como).

**Opción 2 · app de escritorio (Electron):**
```bash
cd desktop
npm install
npm run sincronizar   # copia el demo de public/demo a desktop/app
npm start             # ventana propia del juego
npm run dist          # instaladores: Windows (.exe NSIS), macOS (.dmg), Linux (.AppImage)
```
El progreso persiste en la app entre sesiones y funciona el traspaso con código (v22) y la contraseña guardada (v23). Detalles en `desktop/LEEME.md`.

## Diseño responsive refinado (v26)

Mejoras en pantallas **móviles y tabletas pequeñas** (ancho ≤ 767 px), sin tocar la lógica del juego:

- **Navegación legible**: los botones de la barra inferior ya no bajan a ~10,5 px; ahora mínimo **12 px** y área táctil de 46 px.
- **Botones que se reordenan**: en filas `.row`, si los botones no caben, se parten en varias filas (ancho mínimo 112 px) en vez de quedar apretados en una sola línea y cortarse.
- **Etiquetas y chips**: la fila «¿Qué tan seguro estás?» (Seguro/Dudo/Adivino/No lo sé) usa `flex-wrap` para no desbordarse.
- **Textos largos con corte limpio**: los párrafos (enunciados, explicaciones) rompen palabras largas con `overflow-wrap:anywhere` — ya no aparecen trucos de texto saliéndose de la tarjeta en móvil.
- **Controles al ancho completo**: `select`, `textarea` y campos de texto/contraseña/correo ocupan todo el ancho en móvil (p. ej., las notas de cuentos y los menús desplegables).
- **Textareas del traspaso (v22) y clave guardada (v23)** suben de 11 px a **12 px** para más legibilidad.
- **Títulos compactos**: `h1` a 20 px con interlineado ajustado en pantallas pequeñas.

En tabletas y escritorio (≥ 768 px) nada cambia. El archivo es autocontenido: los ajustes viajan dentro del propio HTML (style `#v26-resp`), así que la versión descargada (v25: «Descargar el juego») también incluye el modo responsive.

**Módulos fuente:** `demo-html/modulos/v26-responsive-general.js` — inyectado igual que v20–v25.

### v33 — Ojo de contraseña + aviso de autocompletado

Problema detectado en la prueba multi-dispositivo: el gestor de contraseñas del celular (Google/Chrome) rellena solito una **clave antigua guardada** de este sitio y el acceso falla con «correo o contraseña incorrectos», aunque la clave real sea correcta.

La app no puede borrar la memoria del navegador, pero ahora ayuda a resolverlo en segundos:

- **Botón «Ver clave»** junto al campo de contraseña (pantalla de acceso): muestra/oculta la clave para revisar qué autocompletó el navegador y corregirla a mano.
- **Aviso visible** bajo el campo: explica que si el navegador completó la clave y da error, puede tratarse de una clave antigua guardada; se puede borrar y escribirla a mano.
- No cambia nada del flujo de acceso ni de la nube; solo añade el botón y el aviso cuando se ve `S.view==='auth'`.

**Módulo fuente:** `demo-html/modulos/v33-clave.js` — inyectado como bloque `<script>` independiente (patrón v20–v32). Caché PWA a `rscp-v19` / `reto-saber-v17` para forzar la actualización en dispositivos con el demo ya instalado.

**Consejo del lado del celular:** al entrar por primera vez desde un dispositivo, si el gestor ofrece una clave y falla, usa «Ver clave», bórrala y escribe la correcta; luego el navegador ofrecerá actualizar la clave guardada — acepta y quedará sincronizada para la próxima.

### v34 — Diseño ed-tech moderno (lección y examen) con modo oscuro incluido

Dirección elegida: **ed-tech moderno** con foco en las pantallas donde vive el 80 % del tiempo de estudio (Camino → pregunta → resultado), y modo oscuro rediseñado junto al claro.

- **Design tokens**: acento dual índigo→violeta (`--grad`), sombras de profundidad sutil (`--shC`/`--shA`), radios ampliados (tarjetas 20 px).
- **Pregunta**: opciones `.opt` táctiles (radios 14 px, hover con borde acento, anillo al seleccionar, `:active` que «hunde» la opción), retroalimentación con barra lateral verde/roja.
- **Botones primarios**: gradiente índigo→violeta con elevación; chips activos con tinte suave; barra de progreso CN con gradiente.
- **Nodos del Camino**: hover con leve zoom (respeta `prefers-reduced-motion`).
- **Modo oscuro**: superficies elevadas diferenciadas (`--cd2`) para opciones y campos, sombras recalibradas, acento más luminoso — funciona tanto con el interruptor del demo (`data-th`) como con el tema del sistema operativo.
- Todo CSS puro, sin animaciones nuevas que rompan la accesibilidad; respeta el mecanismo original de tokens.

**Módulo fuente:** `demo-html/modulos/v34-diseno.css` — inyectado como `<style>` estático (patrón v30). Caché PWA a `rscp-v20` / `reto-saber-v18`.

### v34.1 — Selector de paleta de colores (el usuario elige)

Las 5 paletas del preview quedaron **dentro de la app**: en **Perfil → Accesibilidad**, junto al modo claro/oscuro, aparece una fila de chips con miniatura de cada paleta:

- **Índigo** (de fábrica) · **Azul océano** · **Esmeralda** · **Coral** · **Magenta**
- Se aplica al instante (custom properties en `:root`), **se guarda en `DB.pref.pal`** y viaja con la nube porque `DB.pref` se sincroniza completo (v27) — el color te acompaña a cualquier dispositivo.
- Cada paleta tiene **variante clara y luminosa para modo oscuro**; al cambiar el tema se re-aplica sola (también si el sistema operativo cambia el tema con «Automático»).
- Un id desconocido (dispositivo viejo o dato corrupto) cae sin ruido a la paleta de fábrica.
- El modo del demo sigue intacto: reusamos `--ac`/`--grad` que ya ocupaba el CSS de v34/v27 para chips, opciones, barras y botones.

**Módulo fuente:** `demo-html/modulos/v341-paletas.js` — bloque `<script>` (patrón v20+). Caché PWA a `rscp-v21` / `reto-saber-v19`.

**Preview para elegir a ojo:** `public/preview-paletas.html` — abierto cerca del demo muestra las 5 paletas maquetadas (claro/oscuro).

### v35 — Iconos propios (SVG) + colores por área

Adiós a los emoji genéricos del sistema, que se ven distintos en cada teléfono:

- **32 iconos SVG únicos** diseñados en la propia app (trazo redondeado, 24×24, `currentColor`): Camino (ruta con paradas), Cuentos (libro), Repaso (flechas), Carreras (birrete), Liga (trofeo), Perfil, corazón, llama, estrellas de lección, diana de misiones, pin, plan, cuaderno, bombilla de pista, candado, altavoz, nube sube/baja, calendario, alerta, check, corazón roto, duelo, medalla, gema, móvil, ojo… Cambian de color con el tema y **se escalan con la paleta que el usuario elija** (v34.1), porque usan `currentColor`.
- **Reemplazo automático post-render** (árbol de texto del body, sin tocar las plantillas del juego): sobrevive a los re-renders y a las nuevas tarjetas de versiones futuras. Detalle curioso: el botón «Tarjetas» usaba un pushpin con codepoint no estándar (U+1F0CD) — también mapeado.
- **Colores por área**: cada nodo del Camino y cada chip de área toma su color — Lectura **azul** `#2563eb`, Matemáticas/Razonamiento **naranja** `#ea580c`, Sociales/Ciudadanas **violeta** `#7c3aed`, Ciencias **verde** `#059669`, Inglés **magenta** `#db2777`, Comunicación Escrita **cian** `#0891b2`; las áreas de carrera de Saber Pro reciben un color estable derivado de su nombre. El nodo muestra el área en su `title` (accesible).
- **Micro-interacción amable**: iconos que crecen sutilmente al pasar el dedo/cursor, el corazón de las vidas late y la llama de la racha flamea — todo dentro de `@media (prefers-reduced-motion: no-preference)`.
- Los `::before` con ✓/✗ de aciertos y errores se conservan (gauges semánticos, no decoración).

**Módulo fuente:** `demo-html/modulos/v35-area-iconos.js` — bloque `<script>` (patrón v20+) con CSS inyectado por el propio módulo (`#rs35css`). Caché PWA a `rscp-v22` / `reto-saber-v20`.

### v36 — Avatar personalizable (primera versión)

Primera mascota editable: 4 formas (Punto, Chigüiro, Zorro, Robot), color, ojos, boca y accesorios, con botón «Sorpréndeme», reacciones en la retroalimentación y persistencia en `DB.pref.av`.

**Módulo:** `demo-html/modulos/v36-avatar.js` (bloque `<script>`, patrón v20+). Caché PWA `rscp-v23` / `reto-saber-v21`.

> Sustituido en v37: menos opciones, arte plano y un bug que desactivaba el avatar fuera de un iframe (en GitHub Pages standalone no aparecía). Conservado aquí solo como hito; el módulo ya no está en el repo.

### v37 — Mascota rediseñada: arte con volumen, 8 formas y movimiento

Rediseño integral del ecosistema de mascota, por las 4 líneas a la vez:

- **Arte pulido en SVG**: cada forma tiene sombra inferior, brillo superior, contorno suave y una **escena propia** (sombra de piso; destello de confeti al acertar). Nada de formas planas pegadas.
- **8 formas**: Punto, **Chigüiro**, Zorro, Robot, **Tucán**, **Perezoso**, Gato y **Búho** — todas dibujadas a mano, cada una con su silueta y detalles (pico naranja del tucán, parches alrededor de los ojos del perezoso, orejas del gato, alas del búho…).
- **Más personalización**: 13 colores + 4 ojos + 4 bocas + 6 accesorios (gorra, gafas, moño, corona, lentes de sol y auriculares), anclados a la cabeza de cada forma.
- **Vida y movimiento**: la mascota **respira y saluda** en la vista previa, **parpadea** cada pocos segundos y **celebra en grande** cuando aciertas (aparece con rebote y confeti). Todo dentro de `prefers-reduced-motion: no-preference`.
- **Editor nuevo en Perfil**: vista previa grande con escena (170 px), chips agrupados y descripción viva («tu Chigüiro con gorra»), más «Sorpréndeme» destacado.
- **Corrección clave**: v36 tenía un guard que apagaba todo el avatar cuando el demo se abre **fuera de un iframe** (o sea, en GitHub Pages standalone). Eliminado: la mascota funciona en cualquier contexto.
- **Compatibilidad**: los datos guardados de v36 (y de versiones indexadas numéricamente) se leen igual; los datos corruptos caen a valores de fábrica.
- **Adiós al emoji restante**: el catálogo de iconos propios se amplía de 32 a **62 iconos SVG** (nuevos: reloj, reloj de arena, pausa, bandera de reporte, cerrar, casilla, trébol, dado, dedo, disquete, gráfica, llave, impresora, escudo, brújula y reproducir) y se mapean los 26 caracteres que aún se veían como emoji (✓✕...). Verificado con prueba automática: **cero emojis visibles** en Perfil/Camino/Liga (en v38 se elimina también la última excepción, ver abajo).
- **Guard eliminado en v35** también: los iconos y colores por área ya no dependen del contexto del documento.
- **Preview del arte**: nueva página `preview-mascota.html` con las 16 tarjetas (8 formas × normal/celebrando) para evaluar el diseño de un vistazo.

**Módulo:** `demo-html/modulos/v37-mascota.js` — bloque `<script>` (patrón v20+) con CSS propio (`#rs37css`) y API `window.RS37`; catálogo extendido en `v35-area-iconos.js`. Caché PWA a `rscp-v24` / `reto-saber-v22`.

### v39 — Consola de estudio: barra lateral ed-tech propia (inspirada, no copiada)

Rediseño de la navegacion y del encabezado de seccion inspirado en las consolas de estudio modernas, con identidad 100% propia para no imitar a ninguna marca:

- **Marca propia en la barra lateral**: glifo geometrico de cinco puntos + wordmark CINCO PUNTOS. Ni búhos, ni verdes ajenos, ni logotipos de terceros.
- **Tiles de icono**: cada seccion (Camino, Cuentos, Repaso, Carreras, Liga, Perfil) lleva su icono del catalogo propio en un tile redondeado; el activo queda resaltado con el acento de la paleta del usuario.
- **Banner de seccion**: tarjeta de color con el nombre de la seccion y su subtitulo descriptivo, sobre el contenido (se oculta dentro de lecciones y evaluaciones).
- **Escritorio y movil**: barra lateral ancha en pantallas grandes (icono + etiqueta en fila); en movil se mantiene la barra inferior compacta y la marca se oculta por CSS.
- Inyeccion idempotente tras cada render con observador ligero (mismo patron v35/v38).

**Modulo:** `demo-html/modulos/v39-consola.js` (nuevo). Sin emojis.

### v40 — Editor de mascota rediseñado: consola de creacion a dos columnas

El editor del avatar adopta el patron de los editores de caricatura: todo en una tarjeta, dos columnas:

- **Izquierda**: panel de vista previa grande (radial sutil sobre el fondo de tarjeta) con la mascota viva (respira/parpadea), el nombre descriptivo ("Chigüiro con gorra") y el boton "Sorpréndeme" con icono SVG de dado.
- **Derecha**: columna de **categorias con icono** (forma, color, ojos, boca, accesorio — 4 iconos nuevos en el catalogo v35: `forma`, `paleta`, `boca`, `gorra`) + **rejilla de opciones** de la categoria activa.
- **Cada tile de opcion muestra la mascota con esa opcion aplicada** (no un texto): la forma, los ojos, la boca y el accesorio se ven de verdad antes de tocarlos; el color va como rejilla de swatches redondos con anillo de seleccion.
- **Accesible**: `aria-pressed` en tiles y categorias, `aria-label` con nombre de la opcion, foco de boton nativo.
- En movil la consola se apila: preview arriba, categorias de fila, rejilla debajo. Respeta `prefers-reduced-motion`.
- **Compatibilidad intacta**: mismas acciones `rs37v`/`rs37r`, mismos datos guardados (f/c/o/b/a), misma API `RS37`/`RS36`.

**Modulo:** `demo-html/modulos/v37-mascota.js` (editor dentro del bloque v37; nuevo `css40`). Catalogo v35 ahora con 68 iconos. `preview-mascota.html` actualizada con stub de iconos. Cache PWA a `rscp-v26` / `reto-saber-v24`.

### v38 — Cero emojis, sin ninguna excepción

La regla visual del juego es estricta: **ni un solo emoji en pantalla**, tampoco en los casos que se veían como tipografía.

- **Flechas → ← sustituidas por iconos SVG propios** (`flecha-der`, `flecha-izq`): desaparecen de la meta semanal, dominio, glosario, rutas y textos de navegación, porque el reemplazo es automático en cada render.
- **Marcadores / del CSS eliminados**: las opciones correcta/errónea ya no usan `content:''`; ahora el `::before` dibuja el icono con una máscara SVG (`mask`) en `currentColor`, a tono con el catálogo propio.
- **Iconificador a prueba de todo**: v35 instala un observador ligero (MutationObserver con filtro anti-bucle) que repinta también las vistas que se re-renderizan sin pasar por `render()` (formularios de entrar/crear cuenta, avisos, etc.). Antes esas pantallas quedaban con emojis.
- **Página de preview limpia**: `preview-mascota.html` ya no tiene emoji ninguno (el dado de «Sorpréndeme» es SVG).
- **Verificado con pruebas automáticas**: cero emojis y cero flechas en login, registro, app sembrada y Perfil (texto visible y atributos); navegación Cuentos/Repaso/Carreras/Perfil/Camino y flujo de pregunta sin errores de runtime.

**Módulo:** `demo-html/modulos/v35-area-iconos.js` (catálogo 64 iconos). Caché PWA a `rscp-v25` / `reto-saber-v23`.

### v41 — Perfil por pestañas, texto que encaja, auriculares y ligas con personas reales

- **Pestañas internas del Perfil**: la vista Perfil se divide en tres pestañas con chips propios: **Personalizar** (solo el editor de mascota), **Progreso** (resumen, dominio, metas, evolución, ideas, historial de sesiones y marcadores) y **Ajustes** (voz, ficha imprimible, piloto, panel de acompañamiento, copia de seguridad, banco de preguntas, accesibilidad y tiempo por pregunta). La pestaña se recuerda durante la sesión (`S.ptab`), el editor de mascota solo aparece en Personalizar y la navegación sigue siendo accesible por teclado (`aria-pressed`).
- **Auriculares de la mascota rediseñados**: diadema acolchada con línea de brillo, copas ovaladas con interior, brillo lateral y horquilla hacia la cabeza, ancladas a la línea de ojos de cada forma. Se ve en la galería de `preview-mascota.html` (accesorio 6).
- **El texto encaja en su caja en móvil vertical**: reglas de encaje para botones, chips, filas `.lg`, opciones y el editor (`min-width:0`, `overflow-wrap:anywhere`, elipsis/ajuste), más una capa de compactación bajo 480 px (chips y filas más pequeños, tiles del editor a 56 px). Nada se sale de los cuadros en pantallas estrechas.
- **Ligas y duelos con personas reales**: nueva vista pública `liga_publica` en Supabase (`supabase/ligas.sql` — ejecútala en el SQL Editor) que expone solo nombre, liga, semana y XP/aciertos agregados. Mientras la nube esté activa, el tablero de liga mezcla tus cuentas locales con **cuentas reales sincronizadas** (marcadas con «nube»), y cada fila tiene el botón **Duelar** para retarla en un duelo de 10 preguntas donde el rival responde según su precisión real registrada. Sin nube configurada, todo funciona como antes (cuentas del dispositivo). La lectura anónima expone únicamente el nombre visible y métricas de juego; los correos y los datos privados nunca salen de la fila propia.

**Módulos:** parche base (`perfil`, `liga`, duelos) + `demo-html/modulos/v41-ligas.js`. SQL nuevo `supabase/ligas.sql`. Caché PWA a `rscp-v27` / `reto-saber-v25`.

### v42 — Monedas, tienda y topbar interactivo (estilo kit de estudio)

- **Monedas**: cada punto de XP que ganas te da una moneda. La cartera visible es XP menos gastos (`u.gasto`), así la liga y la temporada siguen midiendo XP puro: la cartera es de compras, el ranking es de competencia. Todo lo visible del bolsillo dice «monedas» (perfil, lección, desafío, simulacro, duelo, tarjetas, contrarreloj, historial y misiones).
- **Topbar interactivo**: en el Camino, junto al nombre, hay tres pastillas tocables — **Vidas**, **Racha** y **Monedas** — que abren sus ventanas propias (estilo kit de estudio, con iconos SVG propios, sin emojis).
  - *Vidas*: tus 5 corazones, «Siguiente vida en…» con cuenta real, recuperar todas por 800 monedas y acceso a modo práctica.
  - *Racha*: número grande de días, barra semanal de los últimos 7 días con los activos marcados, protectores disponibles y compra de protector por 500 monedas.
  - *Monedas*: abre la tienda.
- **Tienda en el Camino**: tarjeta propia con seis artículos — Protector de racha (500, máximo 3), Recuperar todas las vidas (800, se oculta si estás lleno), colores premium Oro real / Cian hielo / Lila neón (900 c/u), Bigote (1200) y Diadema de estrella (1000). Los artículos comprados muestran la etiqueta «Comprado».
- **Candados que compran de verdad**: los candados del editor de avatar (colores premium, bigote, diadema de estrella) ahora compran directamente con tus monedas; si no te alcanzan, abren la tienda con un aviso. Lo comprado viaja con tus preferencias en la nube.
- **Botón «Duelo»**: el reto contra cualquier fila de la liga (bot o persona real) se llama ahora **Duelo**.
- **Cambiar contraseña solo en Ajustes**: la tarjeta aparece únicamente en la pestaña Ajustes del Perfil, no en Progreso ni en Personalizar.

**Módulos:** parche base (topbar, monedas en textos, `touch` con protector, contraseña) + `demo-html/modulos/v42-tienda.js` (nuevo) + icono «moneda» en v35 + artículos premium en v37. Caché PWA a `rscp-v28` / `reto-saber-v26`.

**Corrección (v42.1)**: la ventana emergente ahora es **singleton**: se elimina cualquier capa previa antes de dibujarse (nada de ventanas superpuestas tras un doble toque), se cierra sola al entrar a una lección o cuento, la tarjeta de la tienda se refresca en cada render (la cartera y los precios deshabilitados nunca quedan viejos) y un seguro adicional deja una sola capa al primer click del usuario. Caché PWA a `rscp-v29` / `reto-saber-v27`.

### v43 — Cuentos dentro del mapa del Camino, pestaña Tienda y narración con pesos colombianos

- **Cuentos hace parte del Camino**: la tarjeta de Cuentos (madurez lectora + 4 etapas) ahora se muestra dentro del Camino, y el mapa de puntos termina con un **nodo Cuento** propio — un punto rojo coral con el libro (SVG propio), que abre directamente la etapa actual del lector. Un solo mapa para todo el estudio diario.
- **La pestaña Cuentos ahora es Tienda**: en la barra inferior donde estaba Cuentos vive ahora el botón Tienda (icono de escaparate SVG propio). No es una pestaña: abre la ventana de la tienda v42 sobre la vista actual y se marca como activa mientras está abierta. Los Cuentos seguían accesibles desde la tarjeta y el nodo del mapa.
- **Narración con pesos colombianos**: al escuchar un cuento, todo lo que en la voz suene a dinero se dice en pesos colombianos — `$5.000` se lee «cinco mil pesos colombianos», «moneda(s)» y «COP» se leen «peso(s) colombiano(s)», y los «pesos» ya dichos no se duplican. El texto en pantalla no cambia; es solo el audio. Vía `window.RS43.vozPesos`.
- Botón nuevo de icono «tienda» en v35.

**Módulos:** parche base (nav Tienda, nodo Cuento en el mapa, tarjeta en el Camino, `vozPesos` + su uso en el audio) + `demo-html/modulos/v43-camino-cuentos.js` (color del nodo, API RS43) + sprite «tienda» en v35. Caché PWA a `rscp-v30` / `reto-saber-v28`.

**Corrección (v43.1) — contraste e identidad de ventanas**: la ventana emergente usaba `background:var(--cv)`, una variable **que nunca fue definida** — el fondo quedaba transparente y todo se mezclaba con la app detrás. Ahora: fondo real de tarjeta (`--cd`), franja superior e icono de color **distinto por ventana** (Vidas rosa carmín, Racha naranja ámbar, Tienda con el acento de tu paleta), telón más oscuro detrás, sombra más profunda y filas de tienda diferenciadas. Además se crea la variable `--ac-tx`: el texto sobre botones de acento es blanco en tema claro y **navy oscuro en tema oscuro** (antes era blanco sobre acentos claros como el índigo, azul cielo o esmeralda claro — por eso todo se veía «lavado»). El nodo Cuento sube su coral para legibilidad en ambos temas.

### v44 — Plan nocturno: el estudio del día siguiente, listo desde la noche

- **Se prepara de noche**: al abrir la app después de las 19:00, la app arma tu **Plan nocturno para mañana** (aparece al tope del Camino, en tarjeta propia con barra de avance). Si abres de día, el plan se arma para ese mismo día. Cuando cambia la fecha, se rehace con tus datos más recientes.
- **Todas las áreas, siempre**: 7 bloques — Repaso de tus errores, una lección por **cada área del examen** (5) y un cuento de lectura crítica. Nadie se queda fuera.
- **Énfasis en lo débil**: tus 2 áreas más débiles —según tu evaluación de admisión y los errores guardados en Repaso— van primero y marcadas con la etiqueta **Profundizar**; el resto, con **Reforzar**. El nivel recomendado de cada lección sale de tu puntaje por área. Las áreas sin diagnóstico cuentan como "por medir", no como débiles.
- **Todo es tachable**: cada bloque se marca listo con un toque (el Repaso se marca solo cuando no tienes errores pendientes). Al completar el plan del día ganas **60 monedas** (una sola vez por plan). Botón «Rehacer el plan con lo último» si cambian tus datos.
- Sin emojis: iconos propios (reloj, bandera, cuaderno, libro) del catálogo v35.

**Módulos:** `demo-html/modulos/v44-plan-nocturno.js` (nuevo; plan, CSS y recompensa; `window.RS44` para pruebas, `window.RS44HORA` para fijar la hora en tests). Caché PWA a `rscp-v31` / `reto-saber-v29`.

**Mejora (v44.1) — cajones con aire y ventanas funcionales**: los chips/cajones (carreras, áreas, exámenes) ya no recortan su texto ni quedan apretados en horizontal: las filas **envuelven** en varias líneas con espacio uniforme y cada caja muestra su nombre completo. La ventana emergente (Vidas/Racha) gana aire: más padding y separación (20 px/14 px), corazones más grandes y **botones al ancho completo** en las ventanas centradas — los precios de la Tienda no se tocan, siguen en su fila.

**Corrección (v44.2) — adiós al bucle de recargas de la nube**: el juego se recargaba solo en un bucle infinito para quienes tienen sesión de nube. Causa raíz: al fusionar los datos de la nube con el local, un **empate de XP elegía siempre la copia de la nube**; como el Plan nocturno (v44) regenera el plan y guarda al arrancar, cada carga terminaba con diferencia entre lo local y lo fusionado, y `restaurar()` disparaba `location.reload()` — una y otra vez, sin fin. Ahora: en empate de XP **gana lo local** (no hay diferencia, no hay recarga), y si la nube gana por XP de verdad, se conserva el **plan nocturno más reciente** en lugar de borrarlo. Corregido en las dos rutas de fusión (nube e iframe). Verificado con el test nuevo `test-v442` (6 aserciones vía `RS27.fusionar`: empate idéntico sin recarga, plan sobrevive al empate, nube con más XP conserva el plan local, XP local mayor se mantiene) + batería completa de regresión (v39–v44, bat1–4, cero-emoji, preview, fuzz ×400 secuencias sin violaciones). Caché PWA a `rscp-v33` / `reto-saber-v31`.

### v45 — Evolución de la mascota con el XP

- **Tu mascota crece contigo**: 5 etapas que llegan solas por el **XP total de tu cuenta** (el mismo que alimenta la Liga y la temporada): **Destello** (0 XP) → **Chispa** (150) → **Cometa** (400) → **Estrella** (900) → **Constelación** (1800).
- **Visibles en todas partes**: la capa de evolución se dibuja sobre el avatar del topbar, del Perfil, de la Liga y de las reacciones. Cada etapa suma la anterior: chispa compañera, estela de cometa, insignia de estrella en el pecho y, al final, halo con constelación de dos destellos unidos por una línea punteada.
- **Sin estado extra**: la etapa NO se guarda — se deduce del XP. Así sobrevive intacta a cualquier fusión con la nube y no puede desincronizarse.
- **Tarjeta de progreso en el Perfil**: dentro del editor de la mascota verás tu etapa actual (pill dorada + icono de estrella SVG propio), cuánto llevas dentro de la etapa y **cuántos XP faltan** para la siguiente. En Constelación, la barra se llena del todo.
- Sin emojis: todo es SVG dibujado a mano; el gancho vive en el `avatarSVG` de v37, así que si v45 no está el avatar queda exactamente igual.

**Módulos:** gancho en `demo-html/modulos/v37-mascota.js` + `demo-html/modulos/v45-evolucion.js` (nuevo; etapas, capas SVG, tarjeta de progreso y CSS; API `window.RS45`). Caché PWA a `rscp-v34` / `reto-saber-v32`.

### v46 — Rival sugerido y marcador de duelos entre personas reales

- **Rival sugerido en la Liga**: una tarjeta nueva propone hasta 3 rivales de tu semana y liga — reales de la nube o cuentas de tu dispositivo — ordenados por **cuánto se parecen tus XP semanales** (el primero lleva la marca «tu nivel de XP ahora mismo»). Se reta con el botón **Duelo** de siempre: 10 preguntas y el rival responde con su **precisión real**; sin rivales disponibles, la tarjeta lo explica y sugiere cómo crearlos.
- **Marcador contra cada rival**: al terminar cada duelo se guarda tu registro personal por rival (victorias · derrotas · empates, `u.riv`) y la tarjeta lo muestra («marcador 2V · 1D»). Sobrevive a la nube porque viaja dentro del usuario. La estadística global de duelos de la base (`u.duel`) queda igual: la suma exacta la sigue haciendo la mecánica original.
- Sin duplicados: la tarjeta se refresca en cada render y vive una sola vez por Liga.

**Módulos:** `demo-html/modulos/v46-rivales.js` (nuevo; candidatos, sugerencia por XP semanal, marcador y CSS; API `window.RS46`). 

### v47 — Dos artículos nuevos para la mascota: Sombrero vueltiao y Bufanda sabia

- **Sombrero vueltiao** (9): copa crema con bandas negras y ala ancha — identidad colombiana en tu mascota. **1500 monedas**.
- **Bufanda sabia** (10): bufanda turquesa con cola colgando y flecos, para las noches de estudio. **1300 monedas**.
- Ambos: premium (candado en el editor que compra directo), catálogo de la Tienda con icono SVG propio (vueltiao y bufanda van al sprite v35), y una vez comprados se seleccionan como cualquier accesorio. El catálogo de accesorios del editor pasa de 9 a 11 opciones; Sorpréndeme sigue eligiendo solo entre los 7 gratuitos.
- La calibración de tests existentes se ajustó al catálogo grande (test-v42: máximo de botones de compra; test-bat3: 11 opciones).

**Módulos:** sprites «vueltiao» y «bufanda» en `v35-area-iconos.js`; `ACCS=11`, nombres, anclas y dibujo en `v37-mascota.js`; precios/catálogo/compra en `v42-tienda.js`.

### v48 — Recordatorio del plan nocturno con la app abierta

- Si la aplicación queda abierta, ahora avisa sin que tengas que refrescar: **desde las 19:00** te invita a armar el plan de mañana si aún no existe, y **desde las 20:00** recuerda los bloques pendientes del plan de mañana (una sola vez por día en cada caso; aviso por voz-tirón `say`, sin impedir nada).
- Sin estado nuevo en el usuario: el aviso vive en la sesión. En lección o repaso se calla; con la pestaña quieta lo revisa cada minuto. `window.RS48HORA` permite fijar la hora en pruebas; API `window.RS48`.

**Módulos:** `demo-html/modulos/v48-recordatorio.js` (nuevo; `window.RS48`). Cache PWA a `rscp-v35` / `reto-saber-v33`.

### v49 — Ventanas con aire, precios acordes a las ganancias, icono de objetivos y tienda solo en su pestaña

- **Espacio entre botones en las ventanas (vidas y racha)**: los botones y textos de los cajones ahora quedan en columna con un aire de 10px entre cada elemento (`display:flex` + `gap`), y en móvil ya no se ven pegados ni encimados.
- **Precios de la tienda ajustados a las ganancias**: con una ganancia típica de 100–250 monedas diarias, ahora quedan así: protector de racha **250**, recuperar vidas **350**, colores premium **600** cada uno, bigote **900**, diadema **800**; el Sombrero vueltiao subió a **2500** y la Bufanda sabia a **2000** como artículos de lujo de largo plazo.
- **Icono de objetivos en la cartera**: donde estaba el icono de la moneda ahora está la **diana de objetivos**, dibujada en SVG propio y tocable (abre la tienda) exactamente igual que los iconos de vidas y racha del topbar. El encabezado de la tienda también usa la diana.
- **La tienda vive solo en su pestaña**: se quitó la tarjeta de tienda que estaba incrustada en el Camino (ahora el camino queda limpio). La ventana de la tienda ganó la línea «Tienes N monedas», así que es autosuficiente.
- **Pruebas**: test-v42 reescrito para el flujo nuevo (comprar desde la ventana, nada inyectado en el camino, precios v49), test-v47 recalibrado a 2500/2000. Batería completa en verde; las 3 copias del demo idénticas.

**Módulos:** `demo-html/modulos/v42-tienda.js` (CSS de ventanas, precios, cartera en el modal, inyección reducida) y sprite diana en el MAP del topbar (`v35-area-iconos.js`). Caché PWA a `rscp-v36` / `reto-saber-v34`.

### v50 — La voz lee pesos colombianos en toda la app

- La narración de cuentos ya decía el dinero en pesos colombianos (`$5.000` se leía «cinco mil pesos colombianos», «monedas» se leía «pesos colombianos»); ahora **toda la voz de la app** hace lo mismo: los enunciados narrados, las explicaciones al responder y cualquier aviso hablado en español convierten el dinero a pesos colombianos en el audio.
- Se hace con un envoltorio sobre `speechSynthesis.speak` (vía `RS43.vozPesos`, que es idempotente: un texto ya convertido nunca se vuelve a tocar). El **audio en inglés** (escuchar preguntas) no se toca; en pantalla el texto sigue igual — es solo la voz.
- Re-auditoría «cero emojis» de fondo: 0 emojis en atributos (`title`/`aria-label`/`value`) y 0 emojis sueltos fuera del mapa de iconos — todo lo que podía verse está cubierto.

**Módulos:** `demo-html/modulos/v50-voz-pesos.js` (nuevo; envoltorio de TTS; API `window.RS50`).

### v51 — Dos artículos nuevos para la mascota: Mochila escolar y Corbata de honor

- **Mochila escolar** (11): correas sobre el bloque y maleta naranja al hombro — para llevar la PKM de estudio a todos lados. **1250 monedas**.
- **Corbata de honor** (12): nudo azul con pica y línea de brillo, para los días grandes. **1600 monedas**.
- Ambos: premium (candado en el editor que compra directo), catálogo de la Tienda con icono SVG propio (`mochila` y `corbata` van al sprite v35) y dibujo en `v37` anclado a las guías de cada forma. El catálogo de accesorios del editor pasa de 11 a **13** opciones; Sorpréndeme sigue eligiendo solo entre los 7 gratuitos.

**Módulos:** sprites «mochila» y «corbata» en `v35-area-iconos.js`; `ACCS=13`, nombres, `esPremium` (llaves `b` y `t`), tiles `0..12` y dibujo en `v37-mascota.js`; precios/catálogo/compra en `v42-tienda.js`.

### v52 — Tutorial de bienvenida en 6 mini tarjetas

- **Al registrarse** (tuto 0), el juego abre una guía de **6 mini tarjetas** que explica en texto breve cómo funciona todo al 100%: el Camino y los niveles, las **vidas**, las **monedas y la Tienda**, la **racha**, las **ligas y duelos**, y los **cuentos + el plan nocturno**. Cada tarjeta trae dos botones: **Siguiente** para avanzar y **Saltar** para salir y empezar a jugar (también hay «Empezar a jugar» en la última).
- Cierra definitivamente al saltar o terminar (`tuto 1`, guardado) y **no vuelve a molestar**: ni dentro de lecciones ni repasos. Se puede **reabrir desde Perfil > Ajustes** con «Ver el tutorial de nuevo». Los usuarios antiguos la ven una sola vez y ya.
- Ventana con puntos de progreso, aria-completa, iconos SVG propios del catálogo v35 y **cero emojis** verificado con el recorrido del DOM.

**Módulos:** `demo-html/modulos/v52-tutorial.js` (nuevo; API `window.RS52`). 22/22 pruebas.

### v53 — Banco rotativo ampliado: 10.003 preguntas, 1.429 exactas por área (Saber 11, TyT y Pro)

- Verificación completa del banco rotativo y ampliación hasta **10.003 preguntas únicas**, con **la misma cantidad por área (1.429 × 7)**: Matemáticas, Razonamiento Cuantitativo, Ciencias Naturales, Sociales y Ciudadanas, Lectura Crítica, Inglés y Comunicación Escrita — **en los tres exámenes** (Saber 11, Saber TyT, Saber Pro).
- Espacios combinatorios ampliados en los generadores para sostener la cuota sin repetir: personas y escenarios de Sociales y Ciudadanas (20 nuevos perfiles), pares persona/tiempo de Lectura Crítica (12 × 12), sujetos de Inglés (12) y 4 plantillas nuevas de Comunicación Escrita (no obstante, también, hasta que, de modo que).
- Rotación verificada por usuario: 200 tomas de 5 preguntas sin repetición dentro de cada toma; 0 preguntas malformadas en las 7 áreas.

**Módulos:** `demo-html/modulos/v21-banco-rotativo.js` (ampliado). Pruebas 14/14 + sonda del banco 10.003/10.003.

### v54 — 15 cuentos con etapas, progreso por cuento y audio en inglés

- La biblioteca de cuentos pasa de 1 a **15 historias originales** (biblioteca sin reloj, chigüiro del recreo, bicicleta naranja, mercado de las flores, Sal y luz en Manaure, silbo del cañón, alfombra de aserrín, buque de los atardeceres, fábrica de velas, buque de papel, cancha de los domingos, cartas del Pacífico, niña del acordeón, bus de las siete, campeona callada).
- Cada cuento tiene **4 etapas** (de Lector Acompañado a Lector Autónomo, con cada vez menos ayudas) y **4 preguntas de comprensión**; el progreso se guarda **por cuento** (`cuf`) y la **Madurez lectora** es el total de etapas superadas sobre las 60 posibles.
- Los usuarios viejos se migran solos (el avance de antes pasa al cuento 1). El nodo «Cuento» del mapa y la fila del plan nocturno abren siempre el **cuento actual**.
- **Audio en inglés**: en el lector hay una casilla «Escuchar en inglés» que narra las 6 oraciones en en-US (visibles en la pantalla, con nota de modo bilingüe); en español sigue la voz con pesos colombianos.
- La tarjeta de cuentas se integró al **Camino**: 15 bloques con progreso, etapas bloqueadas/desbloqueadas y accesos directos.

**Módulos:** `demo-html/modulos/v54-cuentos.js` (nuevo; API `window.RS54`). Pruebas 26/26 + batería regresiva completa en verde; las 3 copias del demo idénticas.

### v55 — Camino por etapas, mapa interactivo, Tienda con pestaña propia, 12 paletas y 9 fondos

- **Fin de los módulos de dificultad**: el camino de cada área pasa de 3 niveles (Básico/Intermedio/Avanzado) a **etapas continuas** (Despegue, Fundamentos, Práctica, Constancia, Avance, Reto, Nivel fuerte, Maestría, Élite, Cima, Dominio; 26 lecciones por etapa). Cada área es **un solo camino que se alarga lo necesario** para usar **todas las preguntas del banco** (286 lecciones por área con la cuota v21); las lecciones ya no filtran por nivel, así que el 100 % del banco rota por el camino.
- **Mapa más interactivo**: tarjetas de área con etapa actual y barra de progreso, chips de las 11 etapas, línea de ruta punteada entre nodos, la siguiente lección marcada con un **anillo pulsante** (respeta `prefers-reduced-motion`), botón «Ir a mi etapa» y scroll automático al nodo pendiente.
- **Tienda con pestaña propia** (igual que Camino/Repaso/Carreras, ya no es una capa sobre otras pestañas) y **catálogo ampliado**: protector de racha, recuperar vidas, doble de monedas, 6 colores premium de avatar y 6 artículos nuevos (bigote, diadema de estrella, sombrero vueltiao, bufanda sabia, mochila escolar, corbata de honor).
- **Variedad visual**: las paletas pasan de 5 a **12 combinaciones de color** (todas con contraste AA verificado) y se suman **9 fondos de pantalla** (Clásico, Aurora, Atardecer, Océano, Bosque, Noche estrellada, Dunas, Malla, Puntos) elegibles en Perfil > Accesibilidad y guardados en `DB.pref.fondo`.

**Módulos:** `demo-html/modulos/v55-apariencia.js` (nuevo; API `window.RS55`), `v21-banco-rotativo.js` (reutilizado sin filtro de nivel), `v40-avatars.js` y `v42-tienda.js` (ampliados). 

### v56 — Material oficial del Icfes dentro del juego (retirado en v97)

> **Retirado en diciembre de 2026.** Este módulo incluía preguntas copiadas de cuadernillos del Icfes. Se eliminó del juego (v97), junto con `docs/material-oficial/` y `demo-html/modulos/v56-material-oficial.js`. La tarjeta de Repaso ahora practica el banco original de 5PUNTOS SAS. El texto de abajo se conserva solo como historial.

- Nueva tarjeta **«Material oficial · Icfes»** en la pestaña Repaso: práctica con **82 preguntas oficiales** extraídas de los cuadernillos y guías Saber 11 que el equipo sube al repositorio `material` (Matemáticas, Lectura Crítica, Ciencias Naturales y Sociales y Ciudadanas, con la clave oficial de respuestas). Se practican de a 10 al azar, sin vidas ni límite de tiempo, y cada acierto da 5 monedas.
- Cada pregunta conserva su **afirmación/evidencia evaluada** como retroalimentación («Clave oficial: B. Esta pregunta evalúa: …») y las de las guías traen la **explicación oficial completa**.
- Catálogo de los **20 temas explicados de muestra** (PDFs del repositorio `material`) agrupados por área.
- El dataset completo (137 preguntas normalizadas al esquema de la Tarea 2, con fuentes, URL y licencia) queda en `docs/material-oficial/preguntas-oficiales.json`, validado con `validar_preguntas.py`. Las preguntas que dependen de figuras/tablas no reconstruibles en texto quedan marcadas con `requiere_imagen` y se excluyen del juego hasta disponer de sus imágenes.
- Pendiente para próximas cargas del repo `material`: respuestas del Mini Test 2027, más cuadernillos (Inglés) y los cuentos.

**Módulos:** `demo-html/modulos/v56-material-oficial.js` (nuevo; API `window.RS56`; eliminado en v97).

### v57 — Cuentos alineados al material oficial de Lectura Crítica

- Las 4 etapas de los 15 cuentos ya no son solo niveles de asistencia: cada una entrena una **competencia oficial de Lectura Crítica del Icfes**, tomando los temas del repositorio `material`: **Contenidos locales · Información explícita** (tema 03), **Palabras en contexto** (vocabulario), **Inferencias** (tema 07) y **Reflexión y propósito · Sentido global** (tema 09).
- Cada etapa evalúa **primero la pregunta de su competencia** (las otras tres completan la ronda de 4, con umbral de 2 aciertos para superar la etapa).
- El lector muestra en cada etapa «Esta etapa entrena: Tema NN · <competencia>» y las preguntas se etiquetan con los nombres oficiales (Información explícita, Palabras en contexto, Inferencias, Reflexión y propósito).

**Cambios en el núcleo del demo** (constante `ET`, acción `rq` y ensamblaje de `window.RS54`).

**Caché PWA** subida a `rscp-v38` / `reto-saber-v36`.

### v58 — Sesión blindada, cuentos intercalados y nuevo nombre sin «demo»

**Bugs corregidos (la app ya no se reinicia al recargar):**
- Persistencia blindada: `save()` reintenta con una copia recortada (diario/repaso/historial con tope) si el almacenamiento se llena, y además guarda una **copia espejo mínima** (`retosaber.sesion`) con la sesión y las preferencias. Si el bloque grande se corrompe o no cabe, al abrir de nuevo la app recupera el tema elegido y la sesión activa desde el espejo.
- Se pide `navigator.storage.persist()` para que el navegador no evacue los datos del juego.
- El service worker se registra ahora desde el propio juego (antes nadie lo registraba en producción) y pasa a `rscp-v40` con estrategia **network-first para navegaciones**: cada actualización llega de verdad al usuario y sin conexión sigue abriendo la app.

**Cuentos intercalados en el camino:** el nodo suelto del final desaparece; ahora después de **cada 5 lecciones** aparece el siguiente cuento (rotan los 15) con su etapa de comprensión lectora; los completados se marcan con ✓ verde. La pestaña Cuentos sigue disponible en el Perfil.

**Nombre y URL sin «demo»:** el archivo canónico pasa a `public/juego/Reto-Saber.html`, la URL pública es `/` (y `/juego/Reto-Saber.html`); la ruta antigua `/demo/Reto-Saber-Demo.html` redirige a la nueva. Todos los textos de la app ya no dicen «demo» (título, pantallas de cuenta, privacidad, descarga, panel parental). Actualizadas las copias (`demo-html/`, `desktop/`), los scripts (`sincronizar.js`, `actualizar_nube.py`, `actualizar_demo.py`), el iframe de la variante React y los tests.

**Caché PWA** subida a `rscp-v40` / `reto-saber-v37`.

### v59 — Camino plegable, misiones en la barra, cuentos solo en Lectura Crítica (en inglés), temas de color, panel de supervisión y esquema Supabase

**Navegación simplificada:**
- Las secciones largas del Camino (Plan nocturno, Desafío) quedan **plegables con un botón a la derecha del título**; el estado (abierto/cerrado) se recuerda entre sesiones (`DB.pref.col`). Todo el contenido del camino aparece ahora debajo del nombre de usuario y del encabezado «Camino».
- El tercer botón de la barra superior (junto a la racha) ya no abre la Tienda: ahora son las **Misiones del día** con contador de misiones completadas; la sección de misiones desaparece del Camino. La Tienda sigue disponible en su pestaña propia.

**Cuentos solo en Lectura Crítica y obligatoriamente en inglés:**
- Los nodos de cuento aparecen únicamente en el camino de **Lectura Crítica** (cada 5 lecciones) y desaparece la sección «Madurez lectora» del final del camino.
- El lector muestra el texto **siempre en inglés** (práctica de lectura crítica en inglés, narrado con voz en-US); se eliminó la casilla «Escuchar en inglés». Los **títulos y las 60 preguntas** de los 15 cuentos pasaron a inglés; las categorías de competencia se mantienen en español para el mapeo con los temas oficiales del Icfes.

**Apariencia:**
- Los fondos degradados se sustituyen por **9 temas de color completos** (fondo, tarjetas, texto, bordes), independientes de la paleta de acentos de los botones: el usuario combina acento + tema libremente.
- La sección **Accesibilidad pasa a «Personalización»** con pestaña propia dentro del Perfil (fuera de Ajustes), con las mismas opciones de tamaño de letra, alto contraste, reducir movimiento, paleta y tema de color.

**Economía ajustada a lo que el usuario gana:**
- Todos los precios de la Tienda se recalibraron a la ganancia real por día (lección 40–60 monedas, misión 15, duelo 30, contrarreloj, desafío 50, plan nocturno 60 ≈ 100–250/día): protector de racha 120, recuperar vidas 100, doble de monedas 250, accesorios de avatar 280–700, colores premium 150–160.

**Supabase (`supabase/schema.sql`, nuevo):**
- Tabla `public.perfiles` (id, email, nombre, rol, grado, baneado, puntos) vinculada a `auth.users` con trigger de alta automática.
- Trigger **`rs_cupo_usuarios`** que cuenta los registros y bloquea el alta con un error claro («CUPO LLENO») al llegar a **50 usuarios** (protege el plan free).
- **RLS estricta**: baneados sin acceso a nada; estudiantes leen/actualizan solo su fila (y un trigger guardián les prohíbe tocar rol/grado/baneado); profesores gestionan únicamente estudiantes de **su mismo grado** (incluido banear/desbanear); admin control total. Funciones auxiliares `SECURITY DEFINER STABLE` para que las políticas no se recursen.
- **Chequeo de baneo en el cliente**: al iniciar sesión y en cada recarga (y cada 60 s) se consulta `baneado`; si está activo, alerta + `signOut()` inmediato. Subida de puntos con `upsert` sobre `perfiles`.
- **Panel de Supervisión** para rol profesor/admin: tabla con el progreso de su grupo (nombre, grado, puntos, estado) y botones banear/desbanear, con consultas filtradas por grado y caché de 60 s para minimizar ancho de banda.
- La configuración de la nube quedó marcada con los marcadores **SUPABASE_URL / SUPABASE_ANON_KEY** dentro del juego, apuntando a `supabase/schema.sql`.

**Pantalla de entrada más limpia:** los botones «Privacidad y términos» y «Cargar copia de cuenta» salieron de la pantalla de entrada; «Privacidad y términos» ahora se abre desde **Ajustes** (Perfil > Ajustes) y la carga de copia sigue en su tarjeta de Ajustes.

**PWA:**
- Nuevo `public/manifest.json` (nombre, idioma es, modo standalone, iconos) y `public/sw.js` subido a **`rscp-v41`**: network-first en navegaciones, cache-first en recursos, versionado por `CACHE_NAME` — cada despliegue en Vercel reparte la actualización y limpia la caché antigua.

### v60 — El tema y el color ya no se pierden al recargar (y sin recargas en bucle)

- **Rescate del caché viejo**: los dispositivos con el service worker antiguo (`rscp-v39`, cache-first) seguían abriendo la versión anterior del juego, que es la que perdía el tema. Ahora el juego registra el SW con `updateViaCache: none`, fuerza `reg.update()` al abrir y cada hora, y **recarga una sola vez automáticamente** cuando una versión nueva toma el control (guardia en `sessionStorage` para no repetirse).
- **Fusión de nube: las preferencias del dispositivo se quedan**: al fusionar con la nube (v27), las preferencias locales (tema claro/oscuro, paleta, tema de color, tamaño de letra) ya no son pisadas por la copia vieja de la nube; la nube solo manda las claves de estudio (est/tm/dst/rep) y gana el usuario con más XP. Tras la fusión también se sincroniza el espejo de sesión. Esto elimina la causa del «se devuelve al tema oscuro» y del bucle de recargas (fusión que siempre detectaba cambios y recargaba).
- **Tema de color aplicado al arrancar** desde `ap()` (además del módulo v55), así el fondo elegido vuelve aunque un módulo tarde o falle.
- Caché PWA subida a **`rscp-v42`** (network-first en navegaciones se mantiene).

**Verificación:** arnés de pruebas: recarga normal restaura tema y color; blob corrupto restaura el tema desde el espejo; el espejo ya no pisa un bloque válido (sin ping-pong); fusión de nube con preferencia local ganante, espejo sincronizado y segunda fusión sin cambios (sin recarga); 33 bloques sin errores; test v21 de 10.003 preguntas OK; batería v59 en verde.

### v62 — Seguridad de datos (OWASP Top 10): contraseña cifrada, fuera de la nube y derecho al olvido

Corrige los hallazgos del análisis de seguridad (H1, M1, M2, M3, M4, L1, L2) sin cambiar funcionalidad:

**H1 — La contraseña recordada nunca viaja ni se guarda en claro:**
- Si activas «Recordar contraseña», la clave se guarda en el dispositivo **cifrada con AES-GCM 256** sobre una clave **no exportable** que vive en IndexedDB de ese navegador (sobre `retosaber` > `claves`). El blob de `localStorage` ya no contiene `rec.pw` en texto plano: solo el sobre `v1.iv.cifrado`.
- Si el navegador no ofrece IndexedDB o WebCrypto, la función «recordar» se desactiva con elegancia (nunca se escribe texto plano como respaldo).
- **Migración automática**: al abrir la app, cualquier `rec.pw` antiguo en texto plano se elimina del blob y se sustituye por el sobre cifrado (o se borra si el cifrado no está disponible); la sesión activa se conserva.
- La nube deja de recibir la contraseña: `subir()` (v27) envía el estado **sin `rec`**, así la copia en Supabase ya no contiene credenciales.
- El cambio de contraseña (Perfil) re-cifra el recordatorio en el momento.

**M3/M4 — Derecho al olvido y textos honestos:**
- Nuevo botón **«Borrar mis datos de la nube»** en Perfil > Ajustes (junto a «Ver privacidad y términos»): elimina tu fila de `progreso` y `perfiles` en Supabase y cierra la sesión.
- `supabase/schema.sql`: nuevas políticas RLS **`progreso_delete_propio`** y **`perfiles_delete_propio`** (cada usuario puede borrar su propia fila, baneados excluidos) y una **purga one-time** (sección 10) que limpia `rec` de las copias ya guardadas en `progreso.datos`.
- Los textos de privacidad y la advertencia de la pantalla de entrada describen ahora lo que realmente se guarda en la nube (correo + progreso) y cómo borrarlo.

**M1/M2 — Cabeceras de seguridad (Vercel):** `vercel.json` añade cabeceras globales `/(.*)`: HSTS (1 año, includeSubDomains), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN` y `Permissions-Policy` (cámara, micro, geolocalización y pagos desactivados). La meta-CSP deja de declarar `frame-ancestors` (ignorado dentro de `<meta>`; lo gobierna la cabecera real).

**L2 — supabase-js autoalojado:** la biblioteca ya no depende del CDN: se sirve desde `/vendor/supabase.js` (copia local de `@supabase/supabase-js@2.119.2`); el CDN queda solo como respaldo **con versión fija**.

**L1 — Service Worker más limpio (`rscp-v43`):** las navegaciones se guardan en caché bajo su **URL real** (ya no todo cuelga de `/`) y el respaldo sin red busca primero la URL pedida y luego la portada. El precache incluye `/vendor/supabase.js`.

**Verificación:** arnés de seguridad (registro con «recordar» activo no deja texto plano en el blob; `rec.pw` legado se elimina al cargar conservando sesión y tema; «Entrar como…» no explota sin contraseña; `subir()` excluye `rec` de la carga a la nube) + regresión completa (sesión y tema claros sobreviven a la recarga; privacidad/copia solo en Ajustes; cuentos solo en Lectura Crítica en inglés; misiones del día en la barra; sw `rscp-v43` con vendor; cabeceras globales; políticas delete propio y purga) + test v21 (10.003 preguntas únicas) + `npm run build` OK.

### v63 — Mejora continua: duelo en vivo, tareas del profesor, simulacro oficial y calidad blindada

**Nota previa:** el repaso espaciado ya existía (cajas 0/1/3/7 días con `revUp`), igual que el diagnóstico por área/competencia y el simulacro a medida; v63 no los duplica, los complementa.

**Duelo en vivo (nuevo, Supabase Realtime):**
- En la pestaña Liga aparece «Duelo en vivo»: crea una sala y comparte el código de 5 letras, o únete al de un compañero. 10 preguntas (2 por área) en tiempo real: cada acierto del rival se refleja en vivo («tu rival acertó/falló») y al terminar ambos ven el mismo resultado, con ajuste de monedas y estadísticas de duelos si el resultado provisional cambió.
- Las preguntas las genera el anfitrión y viajan por mensajes de broadcast (una por pregunta); sin nube o sin sesión, la tarjeta lo explica y no se rompe.

**Tareas del profesor (nuevo, tabla `public.tareas`):**
- El profesor/admin asigna tareas a su grado desde el Panel de Supervisión (título + detalle), las ve listadas con fecha y puede eliminarlas.
- El estudiante ve «Tareas de tu profesor» en la parte superior del Camino (últimas 10 de su grado, refresco cada 5 min).
- RLS dedicada: profesores solo asignan/leen/eliminan en su grado; estudiantes solo leen las de su grado; admin todo; baneados fuera.

**Simulacro oficial completo (nuevo):**
- Botón «Simulacro oficial completo» en el Camino: formato Saber 11 real — Lectura Crítica 41, Matemáticas 50, Sociales y Ciudadanas 50, Ciencias Naturales 58, Inglés 55 (254 preguntas, 4 h 30 min), con el motor de simulacro existente (respuestas revisadas al final).

**Panel de Supervisión:**
- Nuevo botón «Exportar CSV»: descarga el grupo (estudiante, grado, monedas, estado) listo para Excel/Sheets.

**Portabilidad de datos (nuevo):**
- Botón «Descargar mis datos (JSON)» en Perfil › Ajustes › Privacidad: descarga todo tu estado (sin credenciales) en un archivo legible.

**Recordatorios de racha (nuevo, local):**
- Tarjeta «Recordatorios» en Ajustes: con tu permiso, un aviso local entre 5 y 10 p.m. cuando tu racha está en peligro y no has completado las misiones del día. Sin servidores y como máximo una vez al día.

**Sincronización sin miedo (nuevo):**
- Si la subida a la nube falla (sin red), queda marcada como pendiente y se reintenta automáticamente al recuperar la conexión o al abrir la app; nada se pierde en silencio.

**Registro con nombre y grado en la nube (corrección):**
- El registro vanilla ahora envía `nombre` y `grado` como metadatos de Supabase, así `public.perfiles` nace completo y las funciones por grado (profesor, panel, tareas) funcionan desde la primera cuenta. El guardián del schema permite al estudiante completar su grado una única vez si nació vacío.

**Seguridad (continuación de v62):**
- **Guardián de puntos** (`rs_guardia_puntos`, schema sección 13): un estudiante no puede inflar `puntos` más de +500 por actualización desde el cliente; el admin no está limitado.
- **Tabla `public.auditoria`** (sección 12): registro de baneos/desbaneos y del borrado de datos en la nube; inserta cada quien lo suyo, lectura solo para admin.
- **Edge Function opcional** `supabase/functions/puntos-validar/`: validación server-side completa de puntos para quien quiera cerrar el círculo (incluye instrucciones de despliegue).
- **Verificación de correo**: activar en el dashboard (Authentication › Providers › Email › «Confirm email») para que las cuentas sin verificar no consuman cupos.

**Calidad blindada (CI):**
- Nuevo workflow `.github/workflows/ci.yml`: en cada push/PR ejecuta el banco de 10.003 preguntas, la verificación de invariantes (`tests/v63-bloques.cjs`: 33 bloques compilables, copias sincronizadas, SW versionado, cabeceras, schema) y el contraste WCAG AA (`tools/contraste.cjs`), y el build.

**Accesibilidad — contraste WCAG AA verificado:**
- `tools/contraste.cjs` mide los pares reales de la interfaz (texto principal/secundario sobre fondo, tarjeta y tarjeta secundaria de los 8 temas × 12 paletas). Correcciones aplicadas: texto secundario (`--mu`) oscurecido en los 7 temas claros (quedaba en 3.7–4.5) y **texto de botón adaptativo** (`--ac-tx`) en modo oscuro (los acentos claros `acD` con texto blanco quedaban en ~2).
- Sobre `src/` (variante React): no está desplegada; se conserva como laboratorio de migración y el despliegue sigue siendo el HTML único de `public/`.

**PWA:** caché subida a `rscp-v45`.

**Verificación:** batería v63 (API completa, simulacro oficial 254 preguntas/5 áreas/270 min, descarga de datos sin credenciales, sala sin nube no arranca, cola offline, metadatos de registro, auditoría cableada, duelo en vivo sin fingir al rival, schema con tareas/auditoría/guardián) + seguridad v62 (8/8) + regresión (14/14) + v21 (10.003 preguntas) + v63-bloques + contraste AA + build. Todo en verde.

## Archivo de versiones anteriores (convención permanente)

Las versiones históricas, demos y prototipos del proyecto viven en el repositorio privado **`Tonystank2010/reto-saber-prototipos`** (carpetas: `historial/`, `demo-actual/`, `modulos/`, `escritorio/`, `pwa-temprana/`, `react-lab/`, `piloto/`, `marketing/`).

**Convención obligatoria a partir de v63:** cada cambio al proyecto que introduzca una versión nueva debe archivar antes en ese repositorio la versión que queda reemplazada, en `versiones/vN-Reto-Saber.html`, en el mismo PR (o inmediatamente después). El `LEEME.md` del archivo documenta el procedimiento completo.


## v64 — Camino tipo secciones, desafío en misiones y ajustes de uso

**Camino rediseñado (estilo secciones por etapa):**
- Cada etapa del área es ahora una **sección-banner interactiva** (como en la referencia tipo Duolingo): número de etapa, nombre, área, lecciones hechas y barra de avance.
- **Zona de estado con color**: etapa terminada = banda verde con «¡COMPLETADO!» y botón «Repasar»; etapa actual = banda del color de acento con «EN CURSO», botón «Continuar» (te lleva a tu siguiente lección) y la **bandera con el área que se está estudiando**; etapas futuras = atenuadas con «BLOQUEADA».
- El banner completo es **clicable** (abre/cierra las lecciones de esa etapa) y también responde a Enter/Espacio con el teclado; se abre una etapa a la vez, con las lecciones y cuentos en el mapa de nodos de siempre.
- Ya no hay fila de chips de etapas: la navegación es la propia pila de secciones.

**Correcciones y ajustes pedidos:**
- **Bug de colapso arreglado**: al plegar una sección del camino, el botón plegar/desplegar quedaba oculto por el propio CSS y era imposible volver a abrir sin refrescar. Ahora el botón sigue visible (y el encabezado indica el estado con ▸/▾).
- **Desafío de la semana también en Misiones del día**: la ventana de (botón de la barra superior) muestra ahora el bloque del desafío de la semana además de las misiones de hoy (sigue disponible en el Camino).
- **Icono de Duelos cambiado**: parecía un botón de cerrar (dos espadas en X); ahora es en el botón de Duelo, en Duelo en vivo y en las insignias.
- **Plan nocturno eliminado** (módulos v44 y v48): no aportaba y ocupaba mucho espacio. El «Mi plan de hoy» (meta semanal y fecha del examen) se conserva. El juego queda con 33 bloques de script.
- **Renombrado**: «Evaluación de admisión» pasa a «**Examen de conocimientos básicos**» en todos los textos (camino, perfil, encabezado de preguntas, Saber Pro y sugerencias del plan).

**PWA:** caché subida a `rscp-v45`.

**Verificación:** batería de humo v64 (banners de etapa con estados y bandera, clic de banner cambia de etapa, desafío dentro de Misiones, CSS de re-expansión, sin Plan nocturno, renombrado, guante de duelo) + seguridad v62 (8/8) + regresión (14/14) + v63 (11/11) + v63-bloques (33 bloques, copias sincronizadas) + v21 (10.003 preguntas) + contraste AA + build. Todo en verde.

## v65 — Cero emojis, azul profundo y mapa vertical

**Cero emojis en toda la interfaz (en ningún momento):**
- Todos los emojis pasan por el sistema de iconos SVG (RS35) y se renderizan como vector, nunca como carácter. Cobertura verificada al 100 % sobre el archivo completo: no queda ningún emoji sin su icono.
- Iconos nuevos: bandera de etapa, guante de duelo, señal de prohibido (Baneado) y bolsa de tienda.
- **Icono de Duelos cambiado de nuevo**: ya no son espadas cruzadas ni guante; ahora es un **rayo** (sólido), distinto de cualquier icono anterior y sin recordar un botón de cerrar.

**Popup de Misiones más amplio:**
- La ventana de Misiones del día pasa de 380 px a **560 px** (640 px en escritorio), con más padding y filas de artículos más cómodas. Sigue incluyendo las misiones del día y el desafío de la semana.
- **Misiones del día y Desafío de la semana ya no aparecen en la pestaña Camino**: viven únicamente en su ventana (botón de la barra superior), para aligerar la navegación.

**Azul profundo como color primario:**
- El morado índigo se reemplaza por **azul profundo** en toda la interfaz: acento claro `#1d4ed8`, acento oscuro accesible, gradientes de botones, sombras de acento, selección de opciones, chips activos, tema del navegador (theme-color), icono de la app y ficha imprimible.
- La paleta "Indigo" sigue disponible como opción de personalización en Perfil. El contraste WCAG AA se mantiene verificado.

**Mapa de niveles vertical y luminoso:**
- El mapa vuelve a ser **vertical y serpenteante** (nodos en zigzag sobre un eje central), con una **línea luminosa** que conecta las lecciones de la etapa, como en la referencia.
- La lección actual (**nodo "hoy"**) tiene un **anillo de brillo pulsante** en azul; los nodos bloqueados siguen atenuados.

**Pulido tipo Duolingo (escritorio y móvil):**
- Botones primarios con **relieve 3D** que se hunden al tocar (efecto táctil característico), tarjetas más amplias en escritorio y acento azul consistente en ambos temas.

**PWA:** caché subida a `rscp-v46`.

**Verificación:** batería de humo v65 (14 comprobaciones: sin morado primario, azul en temas, meta theme-color, mapa vertical con línea luminosa y glow, popup ampliado, desafío fuera del camino, iconos en MAP, rayo de duelo, título con SVG, capa de pulido, sw, popup completo y camino limpio) + humo v64 (12) + seguridad v62 (8/8) + regresión (14/14) + v63 (11/11) + v63-bloques (33 bloques, copias sincronizadas) + v21 (10.003 preguntas) + contraste AA + build. Todo en verde.

## v66 — Atajos de teclado, calendario de estudio y atajos PWA

**Nota sobre este PR:** además de las novedades de v66, este PR **restaura la v65 en main**: el PR #39 se fusionó antes de que llegara el commit de v65, así que esos cambios (cero emojis con iconos SVG al 100 %, azul profundo, popup de Misiones ampliado, mapa vertical) estaban solo en la rama y no en main. Aquí vuelven a main junto con v66.

**Atajos de teclado en las lecciones:**
- Teclas **1 a 4** para elegir la opción correspondiente y **Enter** (o Espacio) para continuar/corregir.
- Los atajos solo actúan dentro de la lección activa (nunca mientras se escribe en un campo de texto y nunca tras responder).
- Pista visible al pie de la lección: "Atajos: teclas 1 a 4 para responder, Enter para continuar".

**Calendario de estudio:**
- Nueva tarjeta en Perfil con el **calendario del mes**: los días con actividad de estudio se marcan en azul, y hoy tiene un anillo de acento.
- Navegación entre meses: se puede ver el pasado, pero no el futuro (el botón de mes siguiente se desactiva al llegar al mes actual).

**Atajos de PWA (enlaces directos):**
- `/?ir=repaso` abre directamente la sesión de repaso; `/?ir=simulacro` abre el simulacro.
- Definidos como **shortcuts del manifest**: al mantener pulsado el icono de la app en el teléfono aparecen las dos rutas rápidas.
- El enlace se procesa con `history.replaceState` (limpia la URL tras usarlo, sin recargas).

**Pulido de navegación (escritorio):**
- La pestaña activa del menú lateral tiene ahora un fondo de acento suave con esquinas redondeadas (consistente con el estilo Duolingo de v65).
- Los chips no seleccionados destacan su borde en azul al pasar el cursor.

**Manifest:** `theme_color` corregido al azul profundo `#1d4ed8` (había quedado con el morado anterior).

**PWA:** caché subida a `rscp-v47`.

**Verificación:** batería v66 (17 comprobaciones: v65 intacto, cobertura de emojis al 100 % re-verificada sobre el archivo completo, atajos cableados, calendario con navegación y bloqueo de futuro, manifest azul con 2 shortcuts, enlace ?ir= procesado, capa CSS v66, sw v47, popup completo y camino limpio, app viva al terminar) + v63-bloques (33 bloques, copias sincronizadas, sw rscp-v47) + v21 (10.003 preguntas) + contraste AA (8 temas × 12 paletas) + build. Todo en verde.

## v67 — Mapa didáctico serpenteante y camino tipo Duolingo

**Rediseño completo del mapa (nada de camino aburrido):**
- La línea recta del mapa anterior desaparece. Ahora cada etapa es una **ruta serpenteante estilo cerebro**: los nodos se tejen con **conectores curvos** (curvas Bézier suaves) que giran hacia donde va el camino, con **doble trazo luminoso** (halo amplio + línea de acento).
- Los conectores que llevan a lecciones **bloqueadas se ven atenuados**: el recorrido encendido muestra exactamente hasta dónde llegaste.
- El nodo de tu siguiente lección tiene una **burbuja flotante "EMPEZAR"** sobre él (estilo Duolingo), con animación suave, más el anillo de brillo pulsante de v65.
- Nodos más grandes y con **relieve 3D** (base dura que se hunde al tocar): 72 px en móvil y 84 px en escritorio.

**Cabecera del área con anillo de progreso:**
- Nueva cabecera tipo tablero: botón de volver, **anillo de progreso circular** con el porcentaje del área completado (como en la referencia) y el resumen de lecciones superadas y etapa actual.

**Camino tipo Duolingo en todos los dispositivos:**
- Banners de etapa más grandes, con **medallón circular** numerado y sombra dura de 3 px (se hunden los botones al activarse, coherente con el resto de la app).
- Chips de examen y de área más cómodos (píldoras con más padding y peso).
- En escritorio: mapa más ancho (430 px), nodos y conectores más grandes, tipografía de cabecera mayor. En móvil se conserva todo el recorrido sin scroll horizontal.

**PWA:** caché subida a `rscp-v48`.

**Verificación:** batería v67 (15 comprobaciones: conectores curvos con doble trazo, sin línea recta, burbuja EMPEZAR, conectores apagados hacia bloqueados, anillo en cabecera, chips/banners pulidos, nodos grandes en escritorio, sw v48, v65 y v66 intactos, cobertura de emojis al 100 %, render real del mapa serpenteante en el arnés, desbloqueo de conectores con el progreso y app viva) + batería v66 (17, con los dos criterios superados por v67 actualizados) + v63-bloques (33 bloques, copias sincronizadas, sw rscp-v48) + v21 (10.003 preguntas) + contraste AA + build. Todo en verde.

## v68 \u2014 Carga ligera, landing p\u00fablica, push real y pruebas E2E

**Aligerar la carga (HTML de 1,29 MB a 558 KB):**
- El banco de preguntas (585 oficiales de Saber 11 + 510 de Saber Pro, 722 KB) sale del HTML a un archivo externo `banco-rs68.js`, servido con `Cache-Control: public, max-age=31536000, immutable` en Vercel: se descarga una vez y se queda en cach\u00e9 para siempre; el HTML se actualiza sin re-descargar el banco.
- El archivo se carga justo antes del c\u00f3digo del juego, as\u00ed que `BANK` y `GENPRO` siguen estando disponibles de forma transparente.
- **La descarga de v25 sigue produciendo un solo archivo offline**: ahora, adem\u00e1s del HTML, descarga `banco-rs68.js` y lo re-inserta inline antes de guardar.

**Landing p\u00fablica con SEO:**
- Nueva p\u00e1gina de entrada en la ra\u00edz (`/` sirve `landing.html`): explica qu\u00e9 es Reto 5aber, las 7 \u00e1reas, c\u00f3mo funciona y enlaza al juego. Meta description, Open Graph y datos estructurados (JSON-LD WebApplication). Iconos SVG inline (cero emojis) y bot\u00f3n de instalar con `beforeinstallprompt`.

**Push real (notificaciones del navegador):**
- Nueva tabla `push_suscripciones` en Supabase con RLS (secci\u00f3n 13 del schema: guardar, leer y borrar solo lo propio).
- Nueva tarjeta en Perfil para activar/desactivar las notificaciones (m\u00f3dulo `RS68`, bloque v68): pide permiso, suscribe con `pushManager` y guarda la suscripci\u00f3n en la nube si hay sesi\u00f3n.
- Edge Function `enviar-push` lista para desplegar con `web-push`: lee las suscripciones del usuario con SERVICE_ROLE, env\u00eda con TTL de un d\u00eda y limpia las caducadas (404/410). Para activarla: `npx web-push generate-vapid-keys`, `supabase secrets set VAPID_PUBLICA ... VAPID_PRIVADA ... VAPID_ASUNTO ...`, `supabase functions deploy enviar-push` y poner la clave p\u00fablica en `VAPID_PUB` del bloque v68. Sin configurar, la tarjeta lo explica y queda inerte.
- El service worker (`rscp-v49`) cachea la landing y el banco, y ya muestra notificaciones push y responde al clic en ellas.

**Pruebas E2E con Playwright (navegador de verdad):**
- Dos pruebas en Chromium m\u00f3vil (420\u00d7860, es-CO) contra un servidor est\u00e1tico que imita las reescrituras de Vercel: (1) la landing carga y enlaza al juego; (2) registro completo, tutorial y asistente saltados, mapa serpenteante con conectores y anillo, y una lecci\u00f3n entera respondida con los atajos de teclado.
- El nuevo flujo E2E destap\u00f3 y corrigi\u00f3 un **error antiguo de progreso**: la lecci\u00f3n guardaba su avance con la clave `Area|etapa|lecci\u00f3n`, pero el mapa lo buscaba con `Area|L|lecci\u00f3n`, as\u00ed que las lecciones superadas nunca se registraban. Ahora ambas usan la misma clave y completar una lecci\u00f3n desbloquea la siguiente.
- Nuevo job `e2e` en CI (instala Chromium, compila y corre las pruebas) junto al job `test`.

**Verificaci\u00f3n:** bater\u00eda v68 (19 comprobaciones, incluida la app viva con el banco externo y el push) + v67 (15) + v66 (17) + v63-bloques (34 bloques, banco sincronizado en las tres copias, schema con `push_suscripciones`, edge function con VAPID) + v21 (10.003 preguntas) + contraste AA + build (dist con banco y landing) + **E2E 2/2 en Chromium**. Todo en verde.

## v69 \u2014 Ajustes de la interfaz tras la v68

**Tarjeta de notificaciones minimalista:**
- La tarjeta del Perfil se reduce a lo esencial: t\u00edtulo \u00abPermitir notificaciones\u00bb y un bot\u00f3n (Permitir o Desactivar seg\u00fan el estado). Fuera el p\u00e1rrafo largo, la l\u00ednea de estado y el aviso t\u00e9cnico de VAPID.
- El bot\u00f3n ya nunca se muestra deshabilitado; si algo no est\u00e1 disponible (clave, navegador o service worker), el aviso se muestra corto y claro al pulsar.

**La presentaci\u00f3n (asistente de 3 pasos) solo en computador y solo la primera vez:**
- El asistente de bienvenida (Mi examen, Tareas de tu profesor, \u00bfQu\u00e9 vas a evaluar?) ahora solo aparece en pantallas de 768 px o m\u00e1s (computador) y solo mientras el usuario no lo haya completado ni omitido. En celular se entra directo al juego.

**Examen de conocimientos b\u00e1sicos sin menci\u00f3n de examen:**
- El texto \u00abExamen de conocimientos b\u00e1sicos\u00bb ya no muestra detr\u00e1s el examen activo (Saber 11 / Saber Pro); queda solo el nombre del examen b\u00e1sico.

**Mi plan de hoy, solo en Misiones del d\u00eda:**
- La tarjeta \u00abMi plan de hoy\u00bb sale de la pesta\u00f1a Camino y vive en la ventana de Misiones del d\u00eda (junto a las misiones y el Desaf\u00edo de la semana).

**Verificaci\u00f3n:** bater\u00eda v68 (19, con N15 actualizada a la tarjeta minimalista) + v67 (15) + v66 (17) + v63-bloques + v21 + contraste AA + build + E2E Playwright 2/2 (con nueva aserci\u00f3n: en m\u00f3vil el asistente no aparece). Todo en verde.

## v70 \u2014 Racha solo con lecciones y duelos que sobreviven al refresco

**La racha ya no sube al entrar ni con otras actividades:**
- Antes, terminar cualquier actividad (evaluaci\u00f3n, repaso, cuento, duelo, contrarreloj, simulacro o tarjetas) sub\u00eda la racha, y el contador pod\u00eda parecer que crec\u00eda solo al entrar a la app. Ahora la racha se activa \u00fanicamente al terminar una lecci\u00f3n.
- Las dem\u00e1s actividades siguen dando XP, misiones y calendario; solo cambi\u00f3 lo que enciende la racha.

**Duelo en vivo que sobrevive al refresco:**
- Nueva tabla `duelos` en Supabase (secci\u00f3n 14 del schema, con RLS: solo el anfitri\u00f3n y el rival ven y editan su fila). Las respuestas de cada jugador se guardan en columnas separadas (`respuestas_a` y `respuestas_r`) para que ninguno pise las del otro.
- Al crear o unirse a una sala, el duelo se registra en la nube y en el dispositivo; cada respuesta se guarda al momento; al terminar, la sala queda marcada como finalizada.
- Si refrescas la p\u00e1gina (o se cierra el navegador) en medio de un duelo, al volver aparece una tarjeta \u00abDuelo en curso\u00bb en Camino o Ligas con los botones Continuar duelo y Abandonar. Continuar reconstruye la partida exacta: mismas preguntas, tus aciertos, el marcador del rival y el turno donde ibas. Abandonar cierra la sala limpiamente.
- La recuperaci\u00f3n solo aplica si el duelo sigue activo y tiene menos de 6 horas.

**Pasos manuales (una sola vez):** ejecutar la secci\u00f3n 14 de `supabase/schema.sql` en el SQL Editor del dashboard.

**Verificaci\u00f3n:** bater\u00eda v68 (19) + v67 (15) + v66 (17) + v63-bloques (ahora exige la tabla `duelos` en el schema) + v21 (10.003 preguntas) + contraste AA + build + E2E Playwright 2/2. Todo en verde.

## v71 \u2014 Notificaciones autom\u00e1ticas (racha en peligro y nueva tarea)

Hasta ahora el push exist\u00eda pero nadie lo disparaba. La v71 lo pone a funcionar solo:

**Aviso diario de racha en peligro:**
- Nuevo job programado en Supabase (`pg_cron` + `pg_net`, secci\u00f3n 15 del schema): todos los d\u00edas a las 7 p.m. hora de Colombia llama a la Edge Function `enviar-push` con `{"tipo":"racha"}`.
- La funci\u00f3n calcula sola a qui\u00e9nes avisar: usuarios con racha de 1 o m\u00e1s, cuya \u00faltima actividad fue ayer (hoy no han completado ninguna lecci\u00f3n) y que no tienen protector de racha. El mensaje: \u00abTu racha est\u00e1 en peligro\u00bb.
- Con protector de racha activo no se avisa (no est\u00e1n en peligro real).

**Aviso de nueva tarea del profesor:**
- Cuando un profesor asigna una tarea a su grado, el navegador del profesor llama a la misma funci\u00f3n con `{"tipo":"tarea","titulo":"..."}` usando su propia sesi\u00f3n.
- La funci\u00f3n verifica el JWT del que llama, comprueba en `perfiles` que su rol sea profesor, toma SU grado (no acepta grados del exterior) y avisa a todos los estudiantes de ese grado con push activado: \u00abNueva tarea de tu profesor\u00bb.

**Seguridad:**
- El modo directo de la v68 (enviar a un usuario cualquiera) sigue reservado a SERVICE_ROLE; los usuarios autenticados solo pueden pedir el tipo `tarea` y la funci\u00f3n decide destinatarios y contenido.
- La clave SERVICE_ROLE del cron se guarda en el Vault de Supabase, nunca en c\u00f3digo del cliente. Techo de 500 env\u00edos por invocaci\u00f3n.

**Pasos manuales (una sola vez), en este orden:**
1. Ejecutar la secci\u00f3n 15 de `supabase/schema.sql` en el SQL Editor (crea extensiones, funci\u00f3n `rs_push_racha` y el job `rs-racha-diaria`).
2. Redesplegar la funci\u00f3n actualizada: `supabase functions deploy enviar-push` (o desde el dashboard).
3. Guardar la clave service_role en el Vault: `select vault.create_secret('TU_CLAVE_SERVICE_ROLE','rs_service_role');`
4. Probar a mano: `select public.rs_push_racha();` y revisar `select jobname, active from cron.job;`

**Verificaci\u00f3n:** bater\u00eda v68 (19) + v67 (15) + v66 (17) + v63-bloques (ahora exige cron y tipos en la funci\u00f3n) + v21 + contraste AA + build + E2E Playwright 2/2. Todo en verde.
## v72 - Documentos legales de la plataforma (Ley 1581 de 2012)

**Analisis previo de datos y seguridad (OWASP Top 10) y nuevas paginas legales:**
- Tres documentos completos publicados en el sitio, con el estilo de la landing:
  - `/legal/terminos.html`: terminos y condiciones (cuenta, menores de edad y autorizacion del acudiente, uso aceptable, roles, notificaciones, propiedad intelectual, disponibilidad, limitacion de responsabilidad, suspension, ley aplicable).
  - `/legal/privacidad.html`: tratamiento de datos personales conforme a la Ley 1581 de 2012, el Decreto 1377 de 2013 y la Ley 1988 de 2019: inventario de datos tratados y donde viven, finalidades, menores con proteccion reforzada (arts. 7 y 26), consentimiento, encargados (Supabase, Vercel) y transferencia internacional (art. 26), retencion, derechos y derecho al olvido, seguridad y control de cambios.
  - `/legal/cookies.html`: aviso de cookies y almacenamiento local (sin cookies de seguimiento; inventario de localStorage, IndexedDB cifrado y cache del service worker).
- La landing enlaza los tres documentos en su pie (copia byte-identica en `public/index.html`).
- Dentro de la app: la pantalla "Privacidad y terminos" ya no es un borrador; ahora muestra un resumen fiel (datos tratados, menores, derechos, marco legal) y enlaces a los tres documentos completos. El formulario de registro enlaza los terminos y la politica dentro del texto de consentimiento, que ahora menciona tambien la nube.
- Correccion heredada de v68: el tag `<script src="banco-rs68.js"></script>` estaba duplicado en el HTML y el navegador descargaba el banco (734 KB) dos veces; ahora se carga una sola vez en el juego y las dos copias.
- El service worker precarga las tres paginas legales para lectura offline (version rscp-v51).
- Pendiente documentado para el responsable: completar el correo de contacto del responsable del tratamiento en la politica (hoy queda marcado "por definir") y revision juridica humana antes de abrir a usuarios reales.

**Verificacion:** v63-bloques (ampliada con check de documentos legales), v21-unicidad, contraste AA, build y E2E.

## v73 - Panel de estadisticas del grado para el profesor

- Nueva tarjeta "Estadisticas del grado" en Perfil (visible solo para rol profesor o admin, con grado asignado), junto a las tareas del profesor.
- Por cada estudiante del grado muestra: lecciones completadas (contador de claves de leccion superadas), racha, XP, mejor area y area por reforzar (porcentaje de aciertos por area, calculado con el mapa id de pregunta -> area del banco externo), tareas vistas y fecha de ultima sincronizacion.
- Los datos salen de `perfiles` (nombres del grado) y `progreso` (objeto de progreso del estudiante); las politicas RLS existentes ya permiten al profesor leer el progreso de los estudiantes de su grado y nunca ve correos.
- Nueva metrica "tareas vistas": cuando un estudiante ve sus tareas en el camino, la app marca cada tarea vista en su perfil (`tarv`) y la sincroniza a la nube, para que el profesor sepa cuantas de sus tareas llegaron y se vieron.
- Verificacion: v63-bloques (ampliada con check de v73), v21-unicidad, contraste AA, build y E2E Playwright 2/2.


## v74 - Retencion y limpieza de datos (minimizacion, Ley 1581 de 2012)

- Derecho al olvido completo: el autoborrado de la nube (Ajustes, modulo rs61nube) ahora borra tambien las suscripciones push del usuario (`push_suscripciones`) y sus duelos (`duelos` donde sea anfitrion o rival), ademas del progreso y el perfil que ya borraba. Los textos de confirmacion y aviso se actualizaron para decir exactamente que se borra.
- Purga automatica en el servidor: nueva seccion 16 del `schema.sql` con la funcion `public.rs_purgar()` (SECURITY DEFINER), que elimina los duelos terminados con mas de 30 dias de inactividad y la auditoria con mas de 180 dias (6 meses), el periodo de retencion declarado en la politica de privacidad. Minimizacion de datos (art. 4, lit. e).
- Job diario `rs-purga` programado con pg_cron a las 00:30 UTC (19:30 hora de Colombia), reprogramado de forma idempotente (nunca duplica jobs).
- La politica de privacidad ya declaraba estas retenciones; con esta version el comportamiento real del servidor coincide con lo prometido en el documento.

**Pasos manuales en Supabase (SQL Editor, una sola vez):**

1. Ejecutar la seccion 16 completa de `supabase/schema.sql` (crea `rs_purgar()` y programa el job `rs-purga`).
2. Verificar: `select public.rs_purgar();` (no debe fallar) y `select jobname, active from cron.job;` (deben aparecer `rs-racha-diaria` y `rs-purga`).
3. Recordatorio de la v71 (si no se hizo): ejecutar la seccion 15, redesplegar la funcion (`supabase functions deploy enviar-push`) y guardar la clave service_role en el Vault (`select vault.create_secret('CLAVE','rs_service_role');`).

**Verificacion:** v63-bloques (ampliada con check de v74: borrado de push y duelos en el cliente, `rs_purgar`, plazos de 30 y 180 dias y job `rs-purga`), v21-unicidad, contraste AA, build y E2E.

## v75 - Caja de herramientas Icfes integrada en la app

- Nueva tarjeta "Caja de herramientas Icfes" en Perfil, pestana Ajustes (visible para todos los usuarios), con el contenido oficial de las cajas de herramientas del examen Saber TyT y Saber Pro, organizado igual que el Icfes:
  - 1. Practica: simulador oficial PreIcfes (en linea), cajas oficiales de Saber TyT y Saber Pro (cuadernillos de practica de 25 preguntas con respuestas, ejemplos de preguntas explicadas, marcos de referencia e infografias), guia de orientacion de modulos genericos de Saber TyT y cuadernillos oficiales de Razonamiento Cuantitativo y Comunicacion Escrita (PDF descargables para practicar sin internet).
  - 2. Explora: que evalua cada uno de los 5 modulos genericos (Lectura Critica, Comunicacion Escrita, Razonamiento Cuantitativo, Competencias Ciudadanas e Ingles).
  - 3. Conoce tus resultados: como leer los puntajes y los niveles de desempeno.
- Los enlaces apuntan solo a dominios oficiales (icfes.gov.co y demoplexi.icfes.gov.co) y se abren con target _blank y rel noopener noreferrer.
- Nota de no afiliacion: Reto 5aber no pertenece al Icfes; los materiales son de sus autores.
- Verificacion: v63-bloques (ampliada con check de v75), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v76 - Simulacro oficial por bloques (cronometrado y reanudable)

- Nueva tarjeta "Simulacro oficial por bloques" en el Camino (solo con el examen Saber 11 seleccionado): permite rendir el examen prueba por prueba, como el Saber real, en lugar de las 254 preguntas seguidas.
- Los 5 bloques usan la estructura oficial del cuadernillo estandar (Lectura Critica 41, Matematicas 50, Sociales y Ciudadanas 50, Ciencias Naturales 58, Ingles 55; 254 preguntas calificables en dos sesiones de 4 horas y 30 minutos). La guia del Icfes no fija tiempo por prueba, asi que cada bloque usa un tiempo recomendado proporcional a sus preguntas (75, 90, 90, 100 y 95 minutos); la tarjeta lo explica al usuario.
- Cronometro por bloque con el mecanismo existente del simulacro (cuenta atras visible, envio automatico al agotarse el tiempo).
- Guardado automatico del bloque en curso (preguntas, respuestas, posicion y hora de inicio) en `localStorage` (`retosaber.simb`); al cerrar y volver se puede retomar donde iba y el cronometro sigue corriendo, como en el examen real. Al reanudar se reconstruyen las preguntas con el orden de opciones guardado (`qConOrden`), sin rebarajar, para que las respuestas guardadas conserven su sentido.
- Al terminar cada bloque se registra su resultado (aciertos/totales) y se muestra el avance por prueba en la tarjeta; al completar los 5 bloques se muestra el resultado total y se puede empezar de nuevo.
- Abandonar un bloque en curso o empezar de nuevo son acciones explicitas del usuario.
- Los datos del simulacro viven solo en el dispositivo (localStorage, como el resto del progreso local); no se envian a la nube.
- Verificacion: v63-bloques (ampliada con check de v76), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v77 - Mapa de retos estilo circuito y camino tipo seccion

- Rediseño de la pantalla de areas (Camino sin area elegida): nuevo "Mapa de retos" estilo cerebro/circuito. Un nodo central (icono de diana) conectado con lineas luminosas a 5 nodos circulares con iconos SVG propios (Lectura Critica: libro, Matematicas: calculadora, Sociales y Ciudadanas: personas, Ciencias Naturales: matraz, Ingles: texto ABC), cada uno con su porcentaje completado y etapa actual. Para otros examenes se usa una rejilla generica de hasta 8 areas.
- El selector de areas por chips se conserva encima del mapa; los nodos del mapa y los chips usan la misma accion y muestran el mismo dato, sin cambios de logica ni de datos.
- Rediseño del camino de lecciones (dentro de un area): encabezado nuevo tipo seccion con banner verde (degradado, boton de volver, texto "ETAPA N - SECCION M", titulo de la etapa y descripcion), conservando intacto el anillo de progreso SVG que ya existia.
- El nodo actual muestra una etiqueta verde "EMPEZAR" encima del punto, al estilo de la referencia de diseño; el punto actual resalta con un anillo verde suave.
- Limpieza de CSS huerfano: se retiraron las reglas de clases que ya no se usan (rs55area, rs67hd, rs67ht) del bloque de temas y del CSS del encabezado.
- Sin cambios de logica de progreso, XP, ligas ni datos; el flujo del E2E (entrar a area, completar leccion 1, anillo con porcentaje, un solo nodo habilitado) se conserva.
- Verificacion: v63-bloques (ampliada con check de v77), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v78 - Plan al final de la leccion, tienda ampliada y roles protegidos

- La tarjeta "Mi plan de hoy" ya no aparece fija en el Camino: ahora se muestra solo al terminar una leccion, debajo del resumen de resultados, y se calcula en el momento, por lo que refleja siempre lo que el usuario acaba de hacer (siguiente leccion sugerida, repasos pendientes, meta semanal y dias para el examen).
- Tienda corregida: los articulos de avatar y colores aparecian como "Comprado" sin haberlos comprado (condicion de inventario invertida en la pestana Tienda); ahora usa la misma semantica que el panel de Personalizacion, asi que comprado y bloqueado coinciden en toda la app.
- Personalizacion corregida: tres colores premium (Ambar sol, Menta fresca y Rosa chicle) quedaban bloqueados para siempre en el editor aunque se compraran, porque el validor de color solo reconocia tres de los seis premium; ahora valida contra el catalogo completo.
- Tienda ampliada con precios acordes a la economia real (una leccion superada da entre 40 y 60 monedas): 4 colores premium nuevos (Violeta pastel 150, Naranja atardecer 170, Turquesa caribe 170, Carmesi real 180) y 2 articulos de avatar nuevos con SVG propios (Gema del saber 800 y Llave maestra 900), que flotan a los lados de la mascota. Escala completa: ayudas 100-250, colores 150-180, articulos 280-900.
- Roles protegidos en el registro: el trigger handle_new_user ya no confia en el rol de los metadatos del signup; toda cuenta nueva arranca como estudiante. Antes, cualquiera que se registrara por API con data:{rol:'admin'} se auto-promovia. Los roles los otorga un administrador despues del registro. El Panel de Supervision y las Tareas de profesor ya estaban restringidos por rol leido de la nube, con respaldo RLS (nadie se auto-asigna rol, grado ni baneo).
- Verificacion: v63-bloques (ampliada con 2 checks de v78), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v79 - Roles y planes: segmentacion por niveles en la base de datos

- Dos ejes nuevos en `perfiles`, ambos gestionados en la nube (seccion 17 del schema.sql):
  - `rol`: estudiante | profesor | admin | desarrollador. El rol `desarrollador` es el acceso total del dueno del proyecto, con tope duro de 3 cuentas simultaneas (trigger `rs_tope_desarrollador`) y solo se concede por SQL directo; nada en la app lo asigna.
  - `plan`: gratis | pro | premium | premium_plus. Lo concede admin o desarrollador (mas adelante, el pago automatico lo hara una Edge Function con service_role). El guardia de perfiles protege ahora tambien la columna `plan`: nadie puede subirse el plan solo.
- El acceso total (RLS) se centraliza en `rs_es_admin()`, que ahora acepta admin y desarrollador: ver perfiles de todos, auditoria, borrar cuentas, etc.
- Interfaz por rol (aparecen mas cosas segun el rol, leido de la nube):
  - Todos: nueva tarjeta "Mi plan" en Perfil, Ajustes, con el plan actual y que incluye cada nivel (gratis / pro / premium / premium_plus).
  - Profesor/admin/desarrollador: Panel de Supervision y Tareas de profesor (ya existentes, ahora tambien para desarrollador) y el panel muestra "Rol y Plan".
  - Solo desarrollador: tarjeta "Herramientas de desarrollo" con version de la app, conteo del banco de preguntas cargado, estado de la nube y boton para recargar el banco. La gestion del banco (cargar y reemplazar preguntas) queda reservada para este rol.
- Tienda por plan: pro incluye todos los colores premium; premium y premium_plus incluyen ademas los articulos de avatar. Los articulos cubiertos muestran "Incluido en tu plan" y se activan sin gastar monedas (tambien se desbloquean solos en Personalizacion). Las ayudas (protector, vidas, x2) siguen comprandose con monedas en todos los planes.
- Verificacion: v63-bloques (ampliada con 2 checks de v79), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v79.1 - El guardia de perfiles deja administrar desde el servidor

- Correccion de la seccion 7 del schema.sql: el trigger `rs_guardia_perfiles` rechazaba cualquier update sin JWT (`auth.uid() is null`), lo que bloqueaba al propio dueno del proyecto en el SQL Editor de Supabase (conexion como rol `postgres`, sin JWT) y tambien bloquearia a una futura Edge Function de pagos con service_role al conceder planes.
- Ahora el guardia deja pasar a los roles privilegiados de servidor (`postgres`, `service_role`, `supabase_admin`) y sigue bloqueando todo lo demas: el publico (`anon`/`authenticated`) no puede modificar rol, plan, grado ni baneo, igual que antes.
- Verificacion: v63-bloques (ampliada con check de v79.1), v21-unicidad, contraste AA, build.
## v80 - Sistema de diseno: tokens, paletas coherentes y micro-interacciones

- Auditoria de estilos: el CSS acumulado tenia 26 colores hexagonales duros, 13 radios distintos, 19 sombras y 26 tamanos de letra sin escala; varios restos del azul por defecto (rgba(29,78,216)) no seguian la paleta elegida por el usuario.
- Tokens nuevos en :root (con version oscura): alfas del acento --acA1/--acA2/--acA3 (fondos suaves, anillos y selecciones), verde de exito --ok2, radios --r1(9px)/--r3(12px)/--r4(14px)/--r5(18px)/--rP(pastilla) y escala tipografica --f1..--f6 (11 a 26px).
- La aplicacion de paletas en runtime ahora calcula --acA1/2/3 a partir del acento de la paleta elegida (funcion hexA): las 12 paletas tiñen de forma coherente chips activos, ligas, calendario, anillos del Camino y seleccion de respuestas, no solo los botones.
- Normalizacion: todos los restos duros del azul por defecto, los verdes de exito (#15803d/#4ade80), los radios 8-18px y 999px y los tamanos de letra enteros usan ahora tokens (tambien en los estilos en linea de las plantillas, donde var() se resuelve igual).
- Micro-interacciones: transiciones suaves (150 ms) en botones, chips, opciones, puntos del camino y tarjetas, y anillo de foco visible para navegacion por teclado (focus-visible). Todo se desactiva con prefers-reduced-motion.
- Limpieza del schema.sql: se elimino el bloque de verificacion final duplicado (comentario FIN repetido).
- Radar hexagonal estilo FIFA en el Panel de Estadisticas del profesor (v80.1): una cuadricula de tarjetas, una por estudiante, con su radar SVG propio (sin librerias) de aciertos por area (hasta 6 ejes con datos, escala 25/50/75/100%, poligono relleno con el acento de la paleta y animacion de entrada respetando prefers-reduced-motion), mas mini-estadisticas (Lecciones, Racha, XP). La tabla detallada queda colapsada en "Ver tabla detallada" y sus bordes duros ahora usan tokens.
- Verificacion: v63-bloques (ampliada con check de v80), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v81 - Roles simplificados: estudiante, profesor y desarrollador

- El rol 'admin' desaparece del sistema (schema, seccion 18): su poder se concentra en 'desarrollador', que es el unico rol con acceso total (solo el dueno del proyecto lo concede, tope 3 de la seccion 17). Las cuentas 'admin' existentes bajan a 'estudiante' al ejecutar la seccion 18; el dueno les concede 'profesor' a mano si corresponde.
- `rs_es_admin()` pasa a significar SOLO desarrollador: acceso total a todos los grupos y usuarios de la base de datos (perfiles, progreso, auditoria, tareas, push). El profesor queda exactamente como estaba: vigila y expulsa (banea) estudiantes de SU grado, sin ver nada mas.
- El desarrollador puede expulsar grupos completos y reincorporarlos: nuevos controles en el Panel de Supervision (grado + Expulsar grupo / Reincorporar grupo), con registro en auditoria (expulsion_grupo / reincorporacion_grupo). Tambien puede consultar las estadisticas con radar de cualquier grupo: campo de grado en el Panel de Estadisticas.
- La interfaz ya no muestra la palabra "rol": el Panel de Supervision y la tarjeta Mi plan muestran "Plan: X - Nivel de acceso: Y". El plan por defecto sigue siendo gratis para todas las cuentas; solo cambia cuando el dueno lo concede (aun no hay cobro automatico).
- El desarrollador tambien puede avisar tareas por push (la Edge Function enviar-push acepta ahora profesor o desarrollador; redesplegarla tras fusionar).
- Verificacion: v63-bloques (check de v79 actualizado y check nuevo de v81), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v82 - Correcciones del Perfil: duplicado, radar personal y desarrollador por correo

- La tarjeta de preguntas marcadas aparecia DOS veces en el Perfil: se montaba en la plantilla (perfil, pestana Progreso) y ademas el modulo de inyeccion de v20 la insertaba de nuevo despues del Historial. Se retiro el modulo de inyeccion; queda un unico montaje en la plantilla.
- El radar hexagonal (v80.1) ahora tambien aparece en la tarjeta personal "Dominio de practica": radarHex se expone en window.RS63UI.radar y la tarjeta lo dibuja sobre las barras cuando hay 3 o mas areas con respuestas (con las areas oficiales del examen).
- Las tarjetas y controles de desarrollador ("Herramientas de desarrollo", poderes del "Panel de Supervision" como expulsar/reincorporar grupos, estadisticas de cualquier grado y tareas de profesor) ahora exigen ademas del rol desarrollador el correo autorizado (esDev79 / esDevMail, correo tomado de perfiles y confirmado con auth.getUser). Una cuenta con rol desarrollador en la base de datos pero correo distinto ya no ve nada de esto; la tarjeta Mi plan tampoco muestra el nivel de acceso desarrollador fuera de ese correo.
- El profesor conserva todo su alcance actual (vigilar y expulsar estudiantes de su grado); nada cambia para el.
- Pasos manuales en Supabase tras fusionar: 1) degradar desarrolladores que no sean el correo autorizado (guardado en el secreto rs_correo_autorizado del Vault; sustituye <correo-autorizado> abajo, no lo escribas en archivos del repo): update public.perfiles set rol='estudiante' where rol='desarrollador' and id <> (select id from auth.users where email='<correo-autorizado>'); 2) verificar con select email, rol from public.perfiles where rol='desarrollador';.
- Verificacion: v63-bloques (check nuevo de v82), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v83 - Planes en lugar de roles: basico, educativo, pro, premium y desarrollador

- La palabra "rol" desaparece de la interfaz: el Panel de Supervision y la tarjeta Mi plan muestran solo "Plan: X" (con el grado cuando aplica). El antiguo "Nivel de acceso" desaparece.
- Nueva escala de planes en la base de datos: basico (por defecto, reemplaza a gratis), educativo (lo paga una institucion: beneficios de pro para todo un grupo y la tarjeta de supervision y baneo SOLO para el profesor), pro (colores premium), premium (todo lo de pro mas avatar premium; ni basico, ni pro ni premium tienen tarjeta de supervision) y desarrollador (acceso total, supervision y baneo sobre todos los grupos).
- El plan desarrollador solo puede tenerlo la cuenta autorizada (correo guardado en el secreto rs_correo_autorizado del Vault): la funcion rs_es_admin() y el guardia de perfiles/puntos pasan a decidir por plan, y un trigger duro rechaza asignar el plan desarrollador a cualquier otro correo (tope 1). Nadie puede concederselo desde la app; solo se otorga con SQL directo.
- La columna rol queda reducida a lo escolar: estudiante | profesor (solo significa algo dentro del plan educativo). Seccion 19 del schema con la migracion de datos (gratis->basico, premium_plus->premium, profesor->educativo, desarrollador viejo->plan desarrollador solo para el correo autorizado) y las restricciones nuevas.
- Tienda y personalizacion por plan: educativo recibe los mismos articulos incluidos que pro; premium y desarrollador reciben ademas los articulos de avatar premium; premium_plus desaparece.
- La Edge Function enviar-push sigue permitiendo avisar tareas al profesor y ahora al plan desarrollador (redesplegar tras fusionar).
- Pasos manuales en Supabase tras fusionar: ejecutar la seccion 19 completa (migracion + restricciones); verificar con select email, plan, rol from public.perfiles; (tu cuenta: plan desarrollador, rol estudiante) y select count(*) from public.perfiles where plan='desarrollador'; (1). Redesplegar la funcion: supabase functions deploy enviar-push.
- Verificacion: v63-bloques (checks v79/v81 actualizados y check nuevo de v83), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v83.2 - Las tarjetas de desarrollador ya no se heredan entre cuentas del mismo dispositivo

- Problema: el estado de plan y correo (window.RS79, sup59, ts) era global del dispositivo: cuando la cuenta desarrollador iniciaba sesion en la nube, ese estado quedaba pegado y las demas cuentas locales (o renders sin sesion) mostraban las tarjetas de desarrollador aunque no les correspondiera.
- Solucion: nueva funcion limpiarSup() que resetea sup59 y window.RS79 (plan vuelve a basico, correo y rol vacios). Se llama al salir de la nube (RS27.salir, flag __rs79sal), al entrar en una cuenta local (A.in, flag __rs79in) y al salir a la pantalla de autenticacion (A.out, flag __rs79out).
- El Panel de Supervision retira su tarjeta montada cuando no hay sesion de nube o el plan/correo no dan permiso, y se limpia el estado en ese caso.
- Los fetch de perfiles (miPerfil, traerGrado) descartan la respuesta si la cuenta activa cambio durante la peticion (DB.cur!==em0) y limpian el estado si no hay sesion.
- En pantalla las tarjetas de desarrollador solo aparecen con sesion de nube activa de la cuenta con plan desarrollador y el correo autorizado. El servidor ya lo decidia asi; ahora el cliente tambien.
- Nota: si las tarjetas siguen apareciendo tras recargar, ejecutar la seccion 19 corregida del schema (v83.1 ordena primero quitar la restriccion vieja de plan; sin eso la asignacion de desarrollador falla con error 23514).
- Verificacion: v63-bloques (check nuevo de v83.2), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v83.3 - Respaldo de planes viejos en el cliente y migracion lista para copiar

- Contexto: el PR #60 se fusiono antes del push de v83.2, por lo que la correccion de las tarjetas de desarrollador no habia llegado a main; este PR la incluye ademas de lo nuevo.
- El cliente ahora normaliza los planes legacy al leer el perfil: gratis (y vacio) se muestran como basico y premium_plus como premium (normalizarPlan79, aplicada en miPerfil y en plan79). Cualquier rol que no sea estudiante o profesor se muestra como estudiante.
- Con esto la interfaz es correcta aunque la seccion 19 todavia no se haya ejecutado en Supabase; al ejecutar la migracion, los valores quedan normalizados tambien en la base de datos y el respaldo deja de hacer nada.
- Nuevo archivo supabase/migraciones/v83-seccion-19.sql: copia exacta de la seccion 19 del schema.sql lista para pegar en el SQL Editor de Supabase (se verifica en los tests que sea identica al schema).
- Puerta estructural extra: plan79() devuelve basico si no hay sesion de nube activa y esDevMail() exige sesion activa, de modo que ninguna tarjeta de desarrollador pueda verse sin sesion, sin importar el estado que quede en memoria.
- Verificacion: v63-bloques (check nuevo de v83.3 y check v83 ajustado), v21-unicidad, contraste AA, build y E2E Playwright 2/2.
## v84 - Diagnostico externo aplicado: guia operativa, React endurecido, CI determinista y puntuacion server-side revisable

- README: nueva guia operativa como fuente de verdad: la app publicada es public/juego/Reto-Saber.html (Vercel: buildCommand true, outputDirectory public); dist/ es la variante React de laboratorio y no se publica; las E2E sirven public/ imitando las reescrituras de Vercel (probar el mismo artefacto que se despliega). Tabla de scripts SQL por variante, variables por entorno (solo nombres), regla de secretos (service_role solo en servidor/Vault), mecanismo de invalidacion del service worker (CACHE_NAME manual), backups/rollback, tamanos del banco y estado de licencias (material oficial bloqueado hasta confirmacion humana; sin declarar aprobacion legal). El historial de versiones sigue en este README por la convencion de archivo con reto-saber-prototipos.
- supabase/README.md reescrito: que script corresponde a cada variante (schema.sql + migraciones/ para el juego HTML; progreso.sql + ligas.sql para la variante React), sin mezclar conjuntos.
- Variante React: Login.jsx ahora captura fallos de red de signUp/signInWithPassword con mensaje seguro; App.jsx maneja el rechazo de getSession (nunca queda la pantalla de carga sin salida); el puente iframe (Game.jsx) verifica que el mensaje venga de la ventana del iframe esperado y valida el esquema del payload (rs-export exige objeto plano; datos malformados se descartan sin perder el progreso anterior). El guardado previo a pagehide sigue siendo de mejor esfuerzo, con respaldo en localStorage que ya existia.
- CI: npm ci en lugar de npm install (lockfile fijado), cache de npm en e2e y eliminado el build duplicado del job e2e (las E2E sirven public/ y no necesitan dist; el build sigue verificandose en el job test y en app.yml).
- Puntuacion confiable: nueva migracion revisable (NO aplicada) supabase/migraciones/v84-puntos-servidor.sql: tabla rs_ops_puntos con RLS y funcion security definer rs_registrar_puntos(p_op, p_delta) que suma de forma atomica e idempotente (reenviar la misma operacion no suma dos veces), con techo de +500 y tope total de 1.000.000. Queda como propuesta: activarla es una decision de producto que se tomara aparte; nada se despliega a produccion desde aqui.
- Derechos de contenido: nota de bloqueo de distribucion anadida a docs/material-oficial/LEEME.md (carpeta eliminada en v97).
- Escaneo de secretos en el repo: sin claves reales (solo referencias documentales y placeholders).
- Verificacion: v63-bloques (check nuevo de v84), v21-unicidad, contraste AA, build (React compila), E2E Playwright 2/2 sobre public/.
## v85 - La sesion de nube queda atada a la cuenta local: la interfaz se ramifica de verdad por plan

- Raiz del problema persistente (tarjetas de desarrollador en todas las cuentas): la sesion de nube vivia en el DISPOSITIVO, no en la cuenta local. Al salir de una cuenta local (A.out) la sesion de nube segia viva, y al entrar a cualquier otra cuenta el fetch de perfiles volvia a traer el perfil de la sesion anterior (con plan desarrollador) y re-montaba las tarjetas. Limpiar el estado no bastaba porque la sesion seguia activa y el fetch la volvia a llenar.
- Ahora salir a la pantalla de autenticacion (A.out) tambien cierra la sesion de nube (RS27.salir): ninguna cuenta hereda la sesion de la anterior.
- miPerfil se reestructura: PRIMERO confirma la identidad con auth.getUser y compara ese correo con el correo de la cuenta local activa; solo si coinciden carga el plan/rol/grado de perfiles y vincula la cuenta local a ese uid de nube (ub.nube). Si no coinciden (o no hay correo comprobable), cierra la sesion de nube, limpia el estado y la cuenta se muestra en plan basico. Fallo seguro: sin prueba de identidad no se carga ningun plan.
- Resultado: la interfaz de cada cuenta se construye segun el plan de SU sesion comprobada. Un dispositivo donde se uso la cuenta desarrollador no filtra nada a las demas cuentas: cada cuenta ve su propia app (basico ve la base, educativo/pro/premium ven sus beneficios, y las tarjetas de supervision/desarrollador solo existen en la sesion comprobada del correo autorizado).
- Nota: si el correo de la cuenta local y el de la nube llegaran a diferir (p. ej. correo cambiado solo en la nube), la app cierra la sesion de nube por seguridad y sigue en modo local; con iniciar sesion de nuevo queda vinculada.
- Verificacion: v63-bloques (check nuevo de v85), v21-unicidad, contraste AA, build y E2E Playwright 2/2.

## UI 0b8ff6 - Camino sin duplicados: lecciones siempre visibles, etapas en pestana desplegable y dos columnas + ajustes moviles

- Camino dentro de un area: se elimino el banner verde grande (rs77ban con texto estatico de etapa) como seccion permanente; quedaba duplicado con las filas de etapa (rs64et) que mostraban lo mismo (nombre de etapa, area y progreso) justo debajo. Ahora la cabecera es compacta: boton volver, UN boton "Etapa N de 11 · NOMBRE" que abre/cierra una pestana desplegable con todas las etapas, y el anillo de porcentaje al otro lado.
- El mapa de lecciones (path con nodos y conectores) queda SIEMPRE visible en la columna principal, sin necesidad de abrir el panel. La pestana de etapas se despliega inline justo debajo de la cabecera (sin fondo oscuro; tecla Escape o el boton ✕ la cierran).
- Camino en dos columnas desde 1024px (grid rs89wrap): columna principal con la etapa y sus lecciones; columna derecha con el resto de tarjetas (sin vidas, examen en pausa, ruta recomendada, Examen de conocimientos basicos, Division de liga y tarjetas inyectadas de tareas/misiones), sin tarjetas duplicadas. En movil todo se apila en una sola columna.
- Limpieza de duplicado: la funcion banner(u) estaba definida dos veces en el script base (la segunda tapaba a la primera, codigo muerto con tarjetas distintas); se elimino la definicion muerta.
- Movil (continuacion del ajuste anterior): overflow-wrap:break-word en botones (evita letras apiladas), nav inferior a 11px/10px sin partir palabras, cabecera flexible y botones de estadistica compactos.
- Copias sincronizadas (demo-html/, desktop/app/) y E2E actualizada: al entrar al area verifica el mapa (siempre visible) y luego abre la pestana de etapas.
- Verificacion: v63-bloques OK (34 bloques compilables, copias sincronizadas, sw, schema), v21-unicidad OK (10.003 preguntas), github-pages-paths OK, contraste AA OK, build OK.
