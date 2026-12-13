# G7 — Las 20 misiones propuestas (G6) frente al código del juego

Fecha: 13 de diciembre de 2026. Solo lectura del juego; no se cambió código.

## Cómo funcionan hoy las misiones
- Lista `MIS` en `public/juego/Reto-Saber.html` (línea ~1040): 7 misiones `{id, t, n}`: `les` (2 lecciones), `rep` (1 repaso), `duelo`, `con` (contrarreloj), `tar` (10 tarjetas), `ac` (15 aciertos), `sim` (1 simulacro).
- Cada día `misSel(day())` elige 3 al azar con una semilla del día. El progreso se suma con `misAdd(id, n)` desde los puntos donde ocurre la acción. Al cumplir una se dan 15 XP.
- Una misión nueva solo necesita: una fila en `MIS` y una llamada `misAdd('id', 1)` donde ocurre la acción. No hay cambios de backend: el estado vive en `u.mis`, que ya se guarda con la cuenta.
- Ojo: los textos de G6 hablan de «Competencias ciudadanas», «Razonamiento cuantitativo» y «Lectura crítica» como áreas; el área real depende del examen del usuario (`S.area`), así que se deben condicionar al examen o escribirse por área.

## Veredicto por misión
Leyenda: **Ya existe** = equivale a una misión actual; **Lista** = integrable con una fila y un `misAdd`; **Condición nueva** = hace falta medir algo que hoy no se mide; **No** = no recomendable.

| # | Misión G6 | Veredicto | Cómo |
|---|-----------|-----------|------|
| 1 | Lección del área más débil | Condición nueva | Existe `dominioCard` que calcula el área más débil con `u.pst`; falta comparar al terminar la lección (`fin`) con esa área. Sin backend. |
| 2 | 10 preguntas sin fallar | Condición nueva | Pedir una racha de aciertos seguidos: falta un contador de seguidos en `answer`. Más simple: «10 aciertos» es casi la misión `ac` (15). |
| 3 | Revisar 3 errores del cuadernillo | Lista | `cuad` ya existe; sumar `misAdd('cuad', n)` al terminar «Practicar errores». |
| 4 | 50 XP en una sesión | Condición nueva | Hoy hay `xpAdd` sin noción de «sesión»; se puede usar XP del día (`u.mis.p`) con `misAdd` dentro de `xpAdd`. |
| 5 | 5 minutos seguidos | Condición nueva | No hay medidor de tiempo activo; requiere temporizador. No prioritaria. |
| 6 | Simulacro corto | Ya existe | Equivale a `sim`. |
| 7 | Pregunta del día | Condición nueva | El juego tiene desafío semanal (`ds`), no pregunta diaria. Requiere funcionalidad nueva. |
| 8 | Subir de nivel en un área | Condición nueva | Existe progreso por etapas del camino; falta enganchar `misAdd` al avanzar de etapa. |
| 9 | Ganar monedas en la tienda | No | Las monedas se gastan en la tienda, no se ganan; la misión no tiene sentido tal cual. |
| 10 | Mantener la racha | Lista | Completar una lección ya sube la racha; usar `les` con n=1 o `misAdd` al actualizar la racha. |
| 11 | Practicar Inglés | Lista | `misAdd('ing', 1)` en `fin` si `L.area==='Inglés'`; solo se ofrece a usuarios con ese área. |
| 12 | Practicar Lectura crítica | Lista | Igual que 11, con `L.area`; solo si el examen del usuario la incluye. |
| 13 | Practicar Razonamiento cuantitativo | Lista | Igual; existe solo en Saber Pro/TyT. |
| 14 | Practicar Competencias ciudadanas | Lista | Igual; existe solo en Saber Pro/TyT. |
| 15 | Dos lecciones de áreas distintas | Condición nueva | Guardar las áreas del día en `u.mis` y contar distintas. |
| 16 | 20 preguntas en el día | Lista | Es `ac` pero contando respuestas (no aciertos): `misAdd('resp', 1)` en `answer` (ya hay 3 llamadas `misAdd('ac')`). |
| 17 | Leer una explicación completa | No | No se puede saber si la persona la leyó; sería falso. |
| 18 | Sesión del banco 5puntos | Lista | Ya existe `L.bo` (práctica del banco); `misAdd('banco', 1)` al terminarla. |
| 19 | Compartir progreso / ver liga | Lista | `misAdd('liga', 1)` al abrir la pestaña Liga; «compartir» no existe como acción. |
| 20 | Terminar el día con racha activa | No | Se evalúa al final del día, no durante el juego; ya lo cubre el aviso de racha. |

## Resumen
- Ya existen: 1 (#6).
- Listas con una fila y un `misAdd`: 9 (#3, #10, #11, #12, #13, #14, #16, #18, #19).
- Necesitan una condición nueva sencilla: 6 (#1, #2, #4, #8, #15, y #5 que además necesita un temporizador).
- No recomendadas: 4 (#9, #17, #20 y #7 hasta que exista pregunta del día).

## Propuesta de integración (para Claude, en un PR aparte)
Empezar por las 9 listas en una sola pasada: añadir sus filas a `MIS`, las llamadas `misAdd`, correr `tools/sincronizar-copias.cjs`, subir la `V` del `public/sw.js` y probar con E2E (completar una misión nueva). Las de área (#11 a #14) se ofrecen solo si el área está en el examen del usuario; hay que ajustar `misSel` para filtrarlas.
