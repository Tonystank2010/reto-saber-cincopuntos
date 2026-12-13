# Diseño: pregunta del día

Fecha: 13 de diciembre de 2026. Estado: **diseño para aprobar**; no hay código todavía.
Origen: misión #7 de `MISIONES-DIA-NUEVAS-G6.md` (ver `MISIONES-G7-COMPARACION.md`).

## Idea
Una sola pregunta al día, igual para todos los que preparan el mismo examen, que se responde en 30 segundos desde el inicio. Sirve de motivo corto para abrir el juego y se suma a la racha de misiones.

## Reglas
1. **Una por día y por examen** (Saber 11, Saber Pro, Saber TyT). Cambia a medianoche, hora de Colombia, igual que `day()` del juego.
2. **Sin servidor.** La pregunta se elige de forma determinista con la fecha: `banco filtrado por examen -> índice = hash(fecha + examen) % cantidad`. Mismo día, mismo examen, misma pregunta, sin base de datos ni SQL. Funciona sin conexión.
3. **Calidad:** solo preguntas con `explicacion` propia y 4 opciones. Se excluyen las de audio, las con gráfica larga y las repetidas en los últimos 60 días (guardado en `u.pdd`).
4. **Una sola oportunidad.** Se contesta una vez; después se muestra la explicación y el resultado queda registrado. Sin vidas y sin cronómetro.
5. **Premio:** 5 monedas si acierta, 2 si falla (por haberla intentado). No gasta vidas. Sube la misión «Responde la pregunta del día».
6. **Racha propia (opcional, fase 2):** días seguidos respondiendo la pregunta del día, solo para mostrar; no cambia la racha principal.

## Dónde se ve
- Tarjeta arriba de «Misiones de hoy» en el inicio: título «Pregunta del día», el enunciado en una línea, botón «Responder». Cuando ya la contestó: «Hecha hoy: acertaste / falló» y la hora para la siguiente.
- Al pulsar abre la pregunta en la pantalla de lección con una sola pregunta, sin barra de vidas.
- Si el banco aún no cargó, la tarjeta no aparece (no se muestra error).

## Datos que se guardan (solo en la cuenta, como `u.mis`)
`u.pdd = { d: <día>, id: <id de la pregunta>, ok: 0|1, h: [<ids de los últimos 60 días>] }`
- Se agrega `pdd` a la lista de claves que se guardan y se exportan (`KP`) y a la sanitización de `impCuenta` (objeto, `h` con tope de 60 elementos).
- La liga y los puntos del servidor no cambian: las 5 monedas pasan por `xpAdd` como las demás misiones y por `rs_ops_puntos` si ya aplica.

## Cambios en el código (un PR pequeño)
1. `pddElegir(u)`: devuelve la pregunta del día (determinista, con filtro de calidad y exclusión de las recientes).
2. `pddCard(u)` en el inicio, junto a `misionesCard`.
3. Kind de lección `pdd` (1 pregunta, sin vidas ni cronómetro); al terminar guarda `u.pdd`, da el premio y llama `misAdd('pdd', 1)`.
4. Misión nueva `{id:'pdd', t:'Responde la pregunta del día', n:1}`.
5. Sincronizar copias, subir la `V` del `sw.js`, prueba E2E: la misma pregunta el mismo día, no se puede contestar dos veces, el premio se da una vez y se guarda tras recargar.

## Riesgos y decisiones
- **Trampa por fecha del dispositivo:** si cambian la hora del teléfono ven otra pregunta y cobran otras monedas. Mitigación: tope de 1 premio por día natural guardado en `u.pdd.d`; el premio es pequeño. Con la nube activa se podría validar en servidor después, pero no es necesario ahora.
- **Respuestas filtradas:** al ser igual para todos, se pueden compartir. Es aceptable: es práctica, no una prueba.
- **Pregunta mala:** si una pregunta sale con error, se corrige en el banco y se arregla sola mañana; se puede lista negra por id en una constante.
- **Sin pregunta disponible:** si el filtro deja el banco vacío para ese examen, la tarjeta no aparece.

## Preguntas para la dueña
1. ¿El premio de 5 y 2 monedas está bien, o prefieres otro?
2. ¿La pregunta debe ser la misma para todo el país el mismo día (como está) o variar por persona?
3. ¿Quieres la racha propia de la pregunta del día desde el principio o después?
