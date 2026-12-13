# Roles de los agentes, tareas de Grok y plan de tokens

> **13 de diciembre:** Grok salió del proyecto y Mistral toma las tareas más exigentes. El reparto vigente está en [`ROLES-DE-LAS-IA.md`](ROLES-DE-LAS-IA.md); las secciones sobre Grok de este archivo quedan como historial.

Fecha: 11 de diciembre de 2026. Mantiene la dueña (Tonystank2010).

## 1. Quién hace qué

| Agente | Rol | Zona de trabajo |
|---|---|---|
| **Claude** (jefe) | Reparte tareas, revisa PRs, hace el juego (`public/juego/**`), pruebas E2E y documentos. | Todo menos SQL remoto |
| **Mistral** | Base de datos y servidor: SQL, RLS, `supabase/**`, `vercel.json`, funciones edge. | `supabase/**`, `vercel.json` |
| **Grok** | Tareas pequeñas y bien acotadas: pruebas, documentación, revisión de textos, contenido del banco que Claude le indique. | `tests/**`, `docs/**`, `tools/**` (no el juego ni `supabase/**`) |
| **Freebuff** (12-dic) | Reemplaza a Copilot y a DeepSeek: pruebas E2E y revisiones menores, y redacción de preguntas nuevas para el banco (borradores en JSON). Agente gratuito de terminal con publicidad: no darle claves ni datos de estudiantes. | `tests/e2e/**`, `docs/**`, `tools/**`, borradores en `contenido/` (no el juego ni `supabase/**`) |
| ~~Copilot~~ | Retirado el 12-dic: sus tareas pasan a Freebuff. | — |
| ~~DeepSeek~~ | Retirado el 12-dic: la redacción de preguntas pasa a Freebuff (usa `PROMPT-DEEPSEEK-PREGUNTAS.md`). | — |

Claude es el jefe de Grok y de Mistral: Claude escribe cada tarea (con archivo, criterio de
"hecho" y qué NO tocar), ellos la hacen y Claude revisa el PR antes de que la dueña decida fusionar.

## 2. Reglas para Grok (copiar tal cual como instrucción inicial)

> Eres Grok, ayudante del proyecto Reto 5aber (`Tonystank2010/reto-saber-cincopuntos`).
> Claude es tu jefe: solo haces las tareas de la sección 3 de
> `docs/planeacion/ROLES-GROK-MISTRAL-Y-TOKENS.md`, de una en una.
> 1. Una rama por tarea: `grok/<tarea>-<fecha>`. Nunca empujes a `main`.
> 2. Todo entra por PR en borrador. Un commit por tarea.
> 3. Nunca `--force`, `rebase` ni `--amend`. Para traer cambios usa `git merge`.
> 4. Autor de commits: `git config user.name "Tonystank2010"` y
>    `git config user.email "200130703+Tonystank2010@users.noreply.github.com"`.
> 5. No toques `public/juego/**`, `supabase/**`, `vercel.json` ni nada con secretos. Nunca pongas
>    llaves, contraseñas ni correos personales en archivos, issues o PRs.
> 6. No ejecutes SQL ni migraciones en producción.
> 7. Antes de abrir el PR corre `npm test`. Si falla, corrige o anótalo en el PR.
> 8. En el juego no hay emojis (solo en notificaciones). Textos en español sencillo.
> 9. Si una tarea es dudosa, sáltala y déjalo escrito en el PR; no preguntes.
> 10. No toques las preguntas de `HOJA-REVISION-BANCO`.

## 3. Lista de tareas para Grok

| # | Tarea | Archivos | Hecho cuando |
|---|---|---|---|
| G1 | Revisar ortografía y tono de los textos de notificaciones y proponer mejoras | `supabase/functions/enviar-push/reglas.js` (solo leer), propuesta en `docs/` | Documento con 3 variantes por franja, sin emojis en el código |
| G2 | Escribir pruebas unitarias de `avisosLiga` con más casos (ligas de 7, 10, 30; empates) | `tests/push-reglas.cjs` | `npm test` pasa |
| G3 | Revisar accesibilidad de la tarjeta "Comprar monedas" y de "Mi plan" y listar fallos | `docs/calidad/` | Lista priorizada |
| G4 | Redactar guion de ayuda ("Cómo activo mi llave") y preguntas frecuentes | `docs/` | Documento de máx. 1 página |
| G5 | Auditar duplicados y typos en los cuentos del camino | `docs/calidad/` | Informe con ubicaciones |
| G6 | Proponer 20 misiones del día nuevas (texto + condición) para la beta | `docs/planeacion/` | Tabla lista para que Claude integre |

### Estado de las tareas de Grok (13 de diciembre de 2026)

Las seis están hechas y en `main`. Evidencia:

| # | Estado | Evidencia |
|---|---|---|
| G1 | Hecha | `docs/calidad/REVISION-TEXTOS-NOTIFICACIONES-G1.md`: 3 variantes por franja (mañana, media, almuerzo, tarde, racha). |
| G2 | Hecha | `tests/push-reglas.cjs`: ligas de 7, 10 y 30 personas y empates, con el tipo de aviso esperado en cada puesto. |
| G3 | Hecha | `docs/calidad/REVISION-ACCESIBILIDAD-MONEDAS-PLAN-G3.md`: lista priorizada. |
| G4 | Hecha | `docs/GUIA-AYUDA-LLAVE-Y-FAQ-G4.md`: guion y preguntas frecuentes. |
| G5 | Hecha | `docs/calidad/AUDITORIA-CUENTOS-CAMINO-G5.md`: criterios y procedimiento; no encontró duplicados. |
| G6 | Hecha | `docs/planeacion/MISIONES-DIA-NUEVAS-G6.md`: 20 misiones con condición. |

## 4. Tareas de Mistral (estado al 13 de diciembre)

| # | Tarea | Estado |
|---|---|---|
| M11 | Revisión de la migración de llaves y acudientes (plan del 11-dic, issue 200) | **Hecha.** PR [#215](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/215) fusionado; informe `docs/calidad/REVISION-M11.md`. pgTAP pendiente de correr en Supabase local antes de aplicar (sin Postgres/Docker en el entorno de los agentes) |
| M12 | Conectar `avisosLiga` (reglas.js) a una función programada de sábado y domingo ~15:00 hora de Colombia, leyendo la liga desde `rs_liga` / `progreso`. Solo avisos a quien tenga permiso y preferencia "Normal". Sin aplicar nada en producción: dejar la migración y la prueba listas para que la dueña la aplique. | **Hecha.** Modo liga en `enviar-push` + `avisosLigaDeFilas`/`semanaDe` en reglas.js, migración `20261213100000_liga_fin_semana.sql` (sin aplicar) y prueba `tests/push-liga.cjs`: PR [#282](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/282) fusionado (revisión de Claude en PR #285). Falta de la dueña: desplegar la función y aplicar la migración |
| M13 | Revisar `20261211150000_push_cinco_avisos.sql` sin aplicarla, con migración de corrección si hay errores | **Hecha.** PR [#278](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/278) fusionado; informe `docs/calidad/REVISION-M13.md` + corrección `20261212100000_push_franja_search_path.sql` con pgTAP de 8 casos. Aplicarla es de la dueña (con backup y tras desplegar `enviar-push`) |

Pendiente de Mistral más adelante (según el reparto por semanas de la sección 5): RLS y funciones de pagos cuando la dueña elija la pasarela, la tabla `retos` del duelo en tiempo real, y backups y auditoría en la semana 3.

## 5. Plan de tokens (semanal)

Claude no puede ver el contador diario de tokens: la dueña lo consulta en Ajustes > Uso de Claude.
Para gastar menos:

1. **Sesiones cortas y con un solo tema.** Un chat largo cuesta más en cada mensaje. Abrir chat nuevo por cada bloque grande.
2. **Delegar lo mecánico.** Pruebas, redacción de textos y auditorías van a Grok o Mistral (sus planes aparte); Claude solo revisa los PRs.
3. **Tareas programadas livianas.** La supervisión por hora solo hace `git fetch` y una línea de reporte; el plan nocturno actualiza el panel. No subir su frecuencia.
4. **Pruebas completas una vez por entrega**, no tras cada cambio pequeño (`npm test` basta mientras se desarrolla; Playwright completo antes de cada PR).
5. **Pedidos agrupados.** Mejor una lista de cambios por mensaje que mensajes sueltos.

### Reparto por semana

| Semana | Claude (juego y revisión) | Mistral | Grok |
|---|---|---|---|
| 1 (14-20 dic) | Cerrar PR con v118-v123, activación de llave, avatares bloqueados/comprables, revisar PRs | M12, M13 | G1, G2 |
| 2 (21-27 dic) | Pasarela de pagos (UI ya lista; falta elegir Wompi o Mercado Pago), beta: relámpago, tarjetas, misiones | RLS y funciones de pagos | G3, G4 |
| 3 (28 dic - 3 ene) | Pulido, rendimiento, textos | Backups y auditoría | G5, G6 |
| 4 en adelante | Solo correcciones y lanzamiento; sin funciones nuevas grandes | Monitoreo | Contenido y pruebas |

## 6. Notion

La dueña conectó Notion como conector. Propuesta mínima: una base "Tareas" con columnas
Agente (Claude/Mistral/Grok), Estado (Pendiente/En curso/Revisión/Hecha), Semana y Enlace al PR.
Se llena con las tablas de arriba; la fuente de verdad sigue siendo este documento y los issues
`plan-diario` hasta que la dueña confirme que prefiere Notion.

## 7. Freebuff (desde el 12-dic)

- Reglas: las de `AGENTS.md` (autor Tonystank2010, sin `--force` ni rebase, sin emojis en la pantalla del juego, un PR por tarea y Claude revisa antes de fusionar).
- Preguntas nuevas: seguir `docs/planeacion/PROMPT-DEEPSEEK-PREGUNTAS.md`, guardar el lote como JSON en `contenido/lotes/` y pasarlo por `node tools/validar-lote.cjs lote.json`. Claude revisa las respuestas y las pasa al banco; un docente aprueba antes de publicar.
- Temas prioritarios: `docs/planeacion/COBERTURA-TEMAS-SABER11.md`.
- Antes de darle el repositorio, revisar la política de privacidad de Freebuff (la privacidad depende de lo que declara el proveedor).
