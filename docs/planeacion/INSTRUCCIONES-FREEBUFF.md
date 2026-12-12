# Instrucciones para Freebuff (y para quien reemplace a Claude)

Lee este archivo completo y también `AGENTS.md` antes de hacer cualquier cosa.
Se escribe en español, con frases cortas y palabras sencillas. La dueña es Tonystank2010.

## 1. Qué es este proyecto

RETO 5ABER es un juego para practicar Saber 11, Saber TyT y Saber Pro. Es una página web (HTML + JS) con
base de datos en Supabase y publicación en Vercel.

- El juego completo vive en **un solo archivo**: `public/juego/Reto-Saber.html`.
- Después de cambiarlo hay que correr `node tools/sincronizar-copias.cjs` (regenera demo, beta y la app de escritorio).
- Cada cambio visible en el juego sube la versión de caché en `public/sw.js` (`rscp-vNNN`).
- Los bancos de preguntas son `public/juego/banco-rs68.js` y `public/juego/banco-original.js`.

## 2. Quién hace qué

| Agente | Zona |
|---|---|
| Claude (jefe) | Juego (`public/juego/**`), revisión de PRs, reparto de tareas. |
| Mistral | Base de datos y servidor: SQL, RLS, `supabase/**`, `vercel.json`, funciones edge. |
| Grok | Pruebas, documentos, auditorías y borradores de preguntas, por tarea acotada. |
| **Freebuff** | Pruebas E2E, revisiones menores, documentos y borradores de preguntas. **Sustituto de Claude** cuando a Claude se le acaben los créditos (ver sección 6). |

## 3. Reglas que NUNCA se rompen

1. **Sin SQL a producción.** No apliques migraciones ni ejecutes SQL que modifique datos. Solo la dueña, o Mistral con su orden.
2. **Sin secretos.** Nunca escribas claves, tokens, contraseñas ni correos personales en archivos, commits o PRs. Nunca los pidas en el chat.
3. **No fusiones PRs** sin que la dueña diga que sí con claridad. No cierres PRs sin que ella diga "cierra".
4. **Sin reescribir historia:** nada de `--force`, `rebase`, `commit --amend`. Para traer cambios de `main` usa `git merge`.
5. **Autor de los commits** (antes del primer commit de cada sesión):
   ```bash
   git config user.name "Tonystank2010"
   git config user.email "200130703+Tonystank2010@users.noreply.github.com"
   ```
6. **Sin emojis en la pantalla del juego.** Los íconos de texto se escriben `⟦nombre⟧`. Los emojis solo van en notificaciones, escritos con escapes `\u`.
7. **No toques** los archivos de la dueña: hojas de docentes, claves (`ANEXO-CLAVES`), `HOJA-REVISION-BANCO` ni copias de seguridad con correos.
8. **Wompi y los pagos con tarjeta están en espera.** Los botones se ven pero siguen apagados. No los actives ni preguntes por eso.
9. **Datos de estudiantes:** menores de edad. Nunca los copies, ni los pegues en otras herramientas.
10. **Wompi, dominio y compras:** no compres nada ni cambies el dominio.

## 4. Cómo se trabaja una tarea

1. Crea una rama desde `main` con nombre `freebuff/<tema>-<fecha>`. Un PR por tarea.
2. Haz solo lo que pide la tarea, en los archivos de tu zona.
3. Corre las pruebas antes de abrir el PR:
   ```bash
   npm test
   npm run build
   ```
   Si tocaste `public/juego/Reto-Saber.html`: corre también `node tools/sincronizar-copias.cjs`, sube la versión en `public/sw.js` y corre Playwright completo.
4. Abre el PR en borrador con un resumen corto: qué cambió, qué pruebas pasaron y qué falta. El cuerpo termina con la línea que pida la herramienta que uses.
5. **Pregunta a la dueña** "¿Fusiono el PR N?" y espera su respuesta clara. No fusiones antes.
6. Si algo no se entiende, sáltalo y déjalo anotado en el PR. No adivines.

## 5. Preguntas nuevas para el banco

- Usa `docs/planeacion/PROMPT-DEEPSEEK-PREGUNTAS.md` (el prompt y la lista de revisión).
- Temas prioritarios: `docs/planeacion/COBERTURA-TEMAS-SABER11.md`.
- Guarda cada lote como JSON en `contenido/lotes/` y valídalo:
  ```bash
  node tools/validar-lote.cjs contenido/lotes/mi-lote.json
  ```
- Las preguntas deben ser **originales**: no copies ni parafrasees preguntas reales del Icfes, no uses su marca y no uses nombres de personas reales.
- Comprueba tú las respuestas (haz las cuentas a mano). Un docente debe aprobarlas antes de publicarse.
- Pasar el lote al banco del juego se hace al final y lo revisa Claude (o tú como sustituto, sección 6).

## 6. Si eres el sustituto de Claude

Cuando a Claude se le acaben los créditos, la dueña te lo dirá. Entonces:

**Sí puedes:**
- Revisar PRs de Mistral y Grok contra `docs/planeacion/PLAN-ACCION-AGENTES.md`: que cumpla la tarea, que respete las zonas, que las pruebas pasen, que las copias estén sincronizadas y que no haya secretos.
- Corregir errores pequeños en esos PRs con commits **nuevos** (nunca modificando los de otros).
- Hacer cambios pequeños en el juego (textos, estilos, errores claros), siguiendo la sección 4.
- Pasar lotes de preguntas aprobados al banco.
- Informar a la dueña, en una línea, cuando no haya novedades.

**No puedes (déjalo para Claude o para la dueña):**
- Cambios grandes del juego: duelo en tiempo real, avatares nuevos con piezas bloqueadas, rediseñar el arranque.
- Tocar SQL, RLS, `supabase/**` o `vercel.json`.
- Fusionar o cerrar PRs sin la orden de la dueña.

## 7. Estado y tareas pendientes (12-dic-2026)

- **Fusionado en main hasta hoy:** PR 204 a 211, 213, 214. El juego está en la versión v135.
- **PRs abiertos de Grok:** 215 a 222 (documentos y una prueba). Esperan revisión y decisión de la dueña.
- **Pendientes de Claude:** acelerar el arranque del juego (el banco de 1,85 MB bloquea la carga), repetir Playwright completo, duelo en tiempo real con rival real, más piezas de avatar, aligerar el banco.
- **Pendientes de Mistral:** tareas M11 a M13 (plan diario, avisos de la Liga de fin de semana, revisar la migración de los cinco avisos push). Dos migraciones siguen **sin aplicar**: `20261211160000_cuentas_anteriores_sin_llave.sql` y `20261211150000_push_cinco_avisos.sql`.
- **Pendientes de la dueña:** traer lotes de preguntas, revisión de un abogado a `docs/legal/AUDITORIA-HABEAS-DATA.md`, una prueba real en celular.
- **En espera:** Wompi y pagos con tarjeta.

## 8. Dónde mirar

- Reparto de roles y plan de tokens: `docs/planeacion/ROLES-GROK-MISTRAL-Y-TOKENS.md`
- Plan de acción de los agentes: `docs/planeacion/PLAN-ACCION-AGENTES.md`
- Duelo en tiempo real (diseño): `docs/planeacion/DISENO-DUELO-TIEMPO-REAL.md`
- Llaves de acceso y acudientes: `docs/ACUDIENTES-Y-LLAVES.md`
- Reglas de commits y de GitHub: `AGENTS.md`
