# Roles de las IA del proyecto (13 de diciembre de 2026)

Reemplaza la sección 1 de `ROLES-GROK-MISTRAL-Y-TOKENS.md`. Lo decidió la dueña el 13 de diciembre:
**Grok sale del proyecto** y **Mistral toma las tareas más exigentes**. Mantiene la dueña (Tonystank2010).

## 1. Quién hace qué

| IA | Rol | Zona de trabajo | No hace |
|---|---|---|---|
| **Claude Code** | Implementador principal: convierte un issue aprobado en código, en una rama `feat/`, `fix/` o `chore/`. Reparte las tareas, reúne la evidencia y fusiona los PR que pasan la revisión (autorización permanente del 12-dic). | `public/juego/**`, pruebas E2E, documentos, revisión de contenido | Aplicar SQL, desplegar funciones o tocar secretos en producción. Cambiar el alcance o la arquitectura sin aprobación |
| **Mistral** (el más exigente) | Todo lo difícil o de riesgo: base de datos, servidor, seguridad, rendimiento y depuración. | `supabase/**`, `vercel.json`, funciones edge, `python/**`, `tools/**`, pruebas de seguridad y de carga | El juego (`public/juego/**`). Ejecutar SQL remoto |
| **Codex** | Revisor técnico y colaborador de tareas aprobadas. Revisa PR, issues, pruebas, seguridad/RLS, contenido, accesibilidad y documentación; entrega hallazgos por severidad y veredicto. Puede implementar una tarea aislada solo bajo las condiciones de la sección «Rol ampliado». | Revisiones de solo lectura; para implementación, rama `codex/*` e issue aprobado por la dueña | Tocar `main`, fusionar, cerrar issues ajenos, desplegar, aplicar SQL remoto, manejar secretos, cambiar arquitectura o trabajar en archivos reservados a otro agente |
| **Freebuff** | Explorador de soluciones para problemas pequeños y aislados (2 o 3 alternativas y el fragmento mínimo para probarlas). Además, por ser gratuito y de terminal, hace el trabajo mecánico que era de Grok: pruebas unitarias, documentos de calidad, tablas comparativas y borradores de misiones y textos. | `tests/**`, `docs/**`, borradores en `contenido/lotes/` | Tocar `main`, decidir arquitectura, recibir llaves o datos de estudiantes |
| **Gemini Notebook** | Diseñador instruccional: organiza los temas por área y competencia, detecta vacíos y genera preguntas con explicación, separando Saber 11, Saber Pro y Saber TyT. Pasa a ser la fuente principal de preguntas nuevas. | Borradores de lotes (JSON) a partir de apuntes y temarios | Inventar temario oficial: si falta la fuente, lo dice |
| **Perplexity** | Arquitecto de producto: compara opciones y documenta la elegida en formato ADR (contexto, opciones, decisión y consecuencias). Antes de responder pregunta por el issue o la decisión exacta. | Decisiones que van a `DECISIONES.md` | Escribir código de producción |
| **Nemotron 3 Ultra** | Consultor de razonamiento profundo, sin acceso al repo: diagnóstico, 2 o 3 alternativas, recomendación, evidencia que falta y un plan de validación pequeño. | Problemas complejos que se le pasan por escrito | Implementar cambios o cambiar el alcance |
| ~~Grok~~ | **Retirado el 13-dic.** Sus tareas se reparten abajo. | — | — |
| ~~Copilot~~, ~~DeepSeek~~ | Retirados el 12-dic (ver `ROLES-GROK-MISTRAL-Y-TOKENS.md`). | — | — |
| **La dueña** | Aplicar migraciones, desplegar funciones, decidir lo legal, el titular, el piloto y los pagos. | — | — |

### Flujo normal

1. Un issue aprobado. Si es ambiguo, se pregunta antes de tocar archivos.
2. **Claude Code** implementa en una rama nueva; **Mistral** si es SQL, servidor, seguridad o rendimiento.
3. **Codex** revisa el PR. Claude corrige lo que salga y fusiona.
4. Si Claude y Codex ya intentaron un error y no lo resolvieron, **Mistral** hace de depurador de segunda opinión: máximo 3 hipótesis, un experimento mínimo por cada una y un fix puntual.
5. Las decisiones grandes pasan antes por **Perplexity** (ADR) o **Nemotron** (razonamiento profundo).
6. Las preguntas nuevas (Gemini Notebook o Freebuff) pasan por `node tools/validar-lote.cjs` y por la lectura de Claude, una por una, antes de entrar al banco. Un docente aprueba antes de publicar.

## 2. Lo que era de Grok, redistribuido

Las seis tareas anteriores (G1 a G6) ya están hechas y fusionadas. Lo que quedaba y lo que habría seguido pasa así:

| Antes (Grok) | Ahora | Quién |
|---|---|---|
| G7. Comparar las 20 misiones de `MISIONES-DIA-NUEVAS-G6.md` con el código de misiones (solo lectura) | Tabla "lista para integrar / necesita condición nueva" | Freebuff |
| Pruebas unitarias de reglas (`tests/push-reglas.cjs`, `tests/push-liga.cjs`) | Freebuff las escribe; Codex las revisa | Freebuff |
| Informes de accesibilidad y de textos en `docs/calidad/` | Igual | Freebuff |
| Auditoría de duplicados y typos | Igual | Freebuff |
| Auditoría psicométrica del banco (issue 300) | Criterios y lectura de los ítems | Gemini Notebook, con la lectura final de Claude |
| Preguntas nuevas | Borradores por área y competencia | Gemini Notebook; Freebuff solo como respaldo |
| Scripts de `tools/**` y `python/**` (limpieza del banco) | Ya los hace Mistral (PR 296 y 299) | Mistral |
| Revisión técnica de PR | Revisión por severidad | Codex |

## 3. Tareas más exigentes que pasan a Mistral

Mistral ya tiene la zona de base de datos y servidor; además toma estas, de más difícil a menos, todas **sin aplicar nada en producción** (la dueña lo aplica):

1. **Tabla `retos` del duelo en tiempo real** (diseño en `DISENO-DUELO-TIEMPO-REAL.md`): migración idempotente, RLS con `(select auth.uid())`, bloque `-- VERIFICACION`, prueba pgTAP y Realtime.
2. **Protección del banco desde el servidor** (camino A de `docs/calidad/PROTECCION-BANCO.md`, después del piloto): depósito privado, función de enlace firmado y pruebas.
3. **RLS y funciones de pagos** cuando la dueña elija la pasarela.
4. **Auditoría de seguridad y de rendimiento**: política por política de RLS, `EXPLAIN` de las consultas de liga y de progreso, backups y restauración de prueba.
5. **Pruebas pgTAP** de todo lo que ya existe (`rs_push_franja`, `rs_liga`, llaves y acudientes) y su corrida en Postgres local.
6. **Funciones edge** (`enviar-push` y las que sigan), con pruebas de reglas.
7. **Depurador de segunda opinión** cuando Claude y Codex no logren resolver un error.

Reglas de Mistral, sin cambios: autor Tonystank2010, sin `--force`, rebase ni `--amend`, un PR por tarea, nunca SQL remoto, sin secretos en archivos, sin tocar `public/juego/**`, y cada migración con su verificación.

## 4. Prompts de cada IA

Los prompts completos están en el chat de la dueña. Dato común que debe quedar claro en todos:

> El proyecto es la app de práctica de pruebas Icfes **Reto 5aber** (Saber 11, Saber Pro y Saber TyT). **No usa Next.js**: el juego es un archivo `public/juego/Reto-Saber.html`, con Supabase y Vercel, y Node solo para pruebas y herramientas. Las fuentes de verdad son `docs/planeacion/PROYECTO.md`, `docs/planeacion/DECISIONES.md` (o `docs/DECISIONES.md` si existe) y los issues de GitHub.

Reglas comunes: no inventar alcance ni cambiar la arquitectura sin pedir aprobación; si falta información, preguntar antes de asumir; todo cambio responde a un issue; no agregar dependencias sin justificarlo; al terminar, resumir qué se hizo, cómo probarlo y qué riesgos quedan.

## Rol ampliado de Codex (aprobado por la dueña el 13-dic, issue #310)

Las propuestas 1–5 y 7–12 son revisiones de **solo lectura**: Codex entrega informes y no modifica el artefacto revisado. La propuesta 6 permite implementación aislada con los límites de abajo.

1. Revisar issues antes de implementar: claridad de criterios, alcance, riesgos y consistencia con las fuentes de verdad; informar en comentario, sin editar el issue.
2. Revisar planes de prueba y casos ausentes; Freebuff sigue escribiendo las pruebas.
3. Informar riesgos de seguridad, privacidad, rendimiento y RLS; Mistral implementa en sus áreas.
4. Revisar preparación de PR para producción, sin desplegar ni tocar secretos.
5. Diagnosticar fallos de PR con experimentos pequeños en una copia local descartable; Claude o Mistral hacen el arreglo.
6. Implementar tareas complejas pero aisladas solo con un issue aprobado por la dueña que especifique alcance, criterios y archivos. La primera implementación será una tarea pequeña de prueba. Usar una rama `codex/*`; confirmar que ningún otro agente trabaja en esos archivos; Claude revisa y fusiona el PR.
7. Hacer una segunda verificación independiente de claves: recibir preguntas y opciones sin clave ni pistas, resolverlas primero y después comparar. No editar el banco.
8. Revisar explicaciones y distractores; informar discrepancias sin cambiar el contenido.
9. Hacer auditoría psicométrica de otros módulos solo con un issue distinto y sin duplicar una auditoría activa de Gemini; una persona o Claude valida antes de guardar.
10. Hacer triage de PR abiertos: resumen, zona, riesgos y comprobaciones de copias/caché. La monitorización automatizada es de solo lectura.
11. Revisar accesibilidad y español sencillo cuando no haya otra auditoría activa de Freebuff sobre el mismo alcance.
12. Conciliar documentación con `main`; informar diferencias, sin editar los documentos auditados.

**Límites:** no tocar `main`, fusionar, cerrar issues ajenos, desplegar, aplicar SQL remoto, manejar secretos ni entrar en las zonas asignadas a Mistral. Antes de una implementación, dejar en el issue el archivo o archivos asignados y confirmar que no haya trabajo simultáneo; si no se puede confirmar, detenerse y coordinar con Claude. Toda implementación la revisa Claude antes de fusionar. La aprobación del rol no sustituye la aprobación de cada issue.

## Nota del 13-dic: Gemini Notebook y la auditoría
Gemini Notebook no puede conectarse a GitHub ni a ninguna plataforma: solo trabaja con las fuentes que la dueña le sube y entrega texto que alguien debe copiar. Por eso la auditoría psicométrica de Lectura Crítica Saber Pro (issue #300, lotes 4 a 12) pasa a **Codex**, con la rama `codex/300-auditoria-lectura-critica` y los archivos `contenido/auditoria-saber-pro/**` como únicos asignados. Gemini queda para tareas de contenido que la dueña le pase a mano.
