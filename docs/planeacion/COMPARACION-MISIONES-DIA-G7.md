# G7 — Comparación de las 20 misiones del día con el código del juego

Fecha: 13 de diciembre de 2026.
Tarea: issue [#291](https://github.com/Tonystank2010/reto-saber-cincopuntos/issues/291), tarea G7.
Solo lectura: se revisó `public/juego/Reto-Saber.html` (no se tocó el juego).
Fuente de las misiones: `docs/planeacion/MISIONES-DIA-NUEVAS-G6.md`.

## Cómo funcionan hoy las misiones

- `MIS` tiene 7 misiones: `les` (2 lecciones), `rep` (1 repaso), `duelo` (1 duelo), `con` (1 contrarreloj), `tar` (10 tarjetas), `ac` (15 aciertos), `sim` (1 simulacro).
- `misSel(dia)` elige 3 misiones al día con un generador con semilla por fecha. No se pueden elegir todas.
- `misAdd(id, n)` suma progreso y, al llegar a la meta, marca la misión y da 15 XP. La comprobación solo ocurre **dentro** de `misAdd`.
- Los puntos donde se llama `misAdd`: fin de duelo, fin de contrarreloj, cada acierto, fin de lección, fin de repaso, cada tarjeta y fin de simulacro.
- Datos disponibles: `u.xp` (monedas), `u.streak` (racha), `u.pst` (aciertos y totales por área), `u.ses` (últimas 40 sesiones con XP), `u.sh` (permiso para compartir resumen).
- Modos del juego (`MODO`): lección, evaluación, repaso, recuperar vida, cuentos, desafío semanal, simulacro, duelo, contrarreloj y tarjetas. No hay un modo «banco».

## Tabla de comparación

| # | Misión G6 | Condición G6 | Código actual | Veredicto | Qué falta |
|---|---|---|---|---|---|
| 1 | Completa una lección de tu área más débil | 1 lección del área con menos progreso | `les` cuenta 2 lecciones de cualquier área; `u.pst` guarda el progreso por área | Necesita condición nueva | Comparar áreas al terminar la lección y sumar solo si coincide con la más débil |
| 2 | Responde 10 preguntas sin fallar | 10 correctas seguidas | `ac` cuenta aciertos totales, no seguidos | Necesita condición nueva | Contador de racha diaria que se reinicie al fallar |
| 3 | Revisa 3 errores del cuadernillo | Marcar como revisadas 3 falladas | `rep` cuenta 1 repaso por sesión; no existe «marcar revisada» | Necesita condición nueva | Campo de revisada en `u.rev` y contador de 3 |
| 4 | Gana 50 XP en una sola sesión | 50 XP sin cerrar el juego | `ses()` guarda el XP por sesión, pero no se lee | Necesita condición nueva | Sumar XP de la sesión y cortar al salir |
| 5 | Practica 5 minutos seguidos | 5 min activos en una sesión | No se mide el tiempo | Necesita condición nueva | Marca de inicio y fin por sesión |
| 6 | Completa un simulacro corto | Terminar un simulacro | `sim` ya existe (1 simulacro) | Lista para integrar | Reutilizar `sim`; el tamaño «corto» (8 preguntas) no se distingue |
| 7 | Responde la pregunta del día | Completar la pregunta destacada | No existe pregunta del día | Necesita función nueva | Elegir una pregunta por fecha y mostrarla |
| 8 | Sube de nivel en un área | Subir de nivel en cualquier área | Las áreas tienen etapas y porcentaje de lecciones, no niveles del jugador | Necesita condición nueva | Usar el cambio de etapa como «subir de nivel» |
| 9 | Gana monedas en la tienda | Acción que dé monedas | Las monedas son `u.xp`; no hay evento de tienda | Necesita condición nueva | Comparar `u.xp` antes y después de la compra |
| 10 | Mantén tu racha | Entrar y completar al menos una lección | `les` y `u.streak` ya existen | Lista con cambio pequeño | Misión cumplida si `les` ≥ 1 y `u.streak` ≥ 1 |
| 11 | Practica Inglés | 1 lección de Inglés | Las lecciones no se cuentan por área | Necesita condición nueva | Contador de lecciones por área |
| 12 | Practica Lectura crítica | 1 lección de Lectura crítica | Igual que la 11 | Necesita condición nueva | Contador de lecciones por área |
| 13 | Practica Razonamiento cuantitativo | 1 lección de esa área | Igual que la 11 | Necesita condición nueva | Contador por área; en Saber 11 el área se llama Matemáticas |
| 14 | Practica Competencias ciudadanas | 1 lección de esa área | Igual que la 11 | Necesita condición nueva | Contador por área; en Saber 11 el área se llama Sociales y ciudadanas |
| 15 | Completa 2 lecciones diferentes | Lecciones de dos áreas distintas | `les` (2) no exige áreas distintas | Lista con cambio pequeño | Guardar las áreas de la sesión y exigir dos distintas |
| 16 | Responde 20 preguntas en el día | 20 respondidas | `ac` cuenta solo las correctas | Necesita condición nueva | Contador diario de respondidas, correctas o no |
| 17 | Revisa una explicación completa | Leer la explicación de una fallada | La explicación y «Solución paso a paso» aparecen solas, sin evento | Necesita condición nueva | Detectar la apertura de «Solución paso a paso» |
| 18 | Usa el banco de preguntas | Completar una sesión del banco 5puntos | El banco es la fuente de preguntas, no un modo | Necesita función nueva | Decidir si es una lección normal o un modo aparte |
| 19 | Comparte tu progreso | Compartir o ver la liga | `u.sh` permite compartir el resumen y hay panel de acompañamiento | Lista para integrar | Misión cumplida al activar el permiso |
| 20 | Termina el día con racha activa | Racha ≥ 1 al final del día | No hay revisión de fin de día en el cliente | Necesita condición nueva | Repetiría la 10; conviene descartarla o unirla con la 10 |

## Resumen

- **Listas para integrar (2):** 6 y 19. No piden contadores nuevos.
- **Listas con un cambio pequeño (2):** 10 y 15. Reutilizan `les`.
- **Necesitan condición nueva (13):** 1, 2, 3, 4, 5, 9, 11, 12, 13, 14, 16, 17 y 20.
- **Necesitan una función nueva antes (3):** 7, 8 y 18.

## Recomendación

1. Integrar primero las 4 misiones que no piden contadores nuevos (6, 10, 15 y 19). Es un cambio corto en `MIS` y en las llamadas a `misAdd`.
2. Las 13 que piden condición nueva comparten el mismo problema: `misAdd` solo suma un número por id. Conviene un contador con datos extra (área, racha, XP de la sesión) antes de escribirlas una por una.
3. La 20 se repite con la 10. Se propone dejar solo la 10.
4. Antes de integrar, confirmar los nombres de área de Saber Pro. El juego usa los de Saber 11 (Matemáticas y Sociales y ciudadanas).

## Lo que esto no prueba

- No se probó el juego en el navegador. Todo sale de leer el código.
- `beta.html` y `demo.html` tienen copias del mismo bloque. Si se integran misiones, hay que repetir el cambio en las tres copias o regenerarlas.
