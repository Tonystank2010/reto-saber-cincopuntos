# Revisión G1 — Textos de notificaciones push

Fecha: 11 de diciembre de 2026  
Agente: Grok  
Fuente: `supabase/functions/enviar-push/reglas.js` (solo lectura)

## Observaciones generales

- Los textos actuales están en español claro y motivacional.
- No hay emojis (correcto).
- Tono amable, sin presión excesiva.
- Pequeñas mejoras posibles: consistencia en el uso de "tú", evitar frases un poco planas y reforzar el beneficio concreto.
- La racha usa `{n}` correctamente.

## Variantes propuestas (3 por franja)

### Mañana
**Actuales:**
- Tu reto de hoy te espera / Una lección de 5 minutos ya suma para tu examen.
- Pregunta del día / Entra, responde y gana XP antes de que se te pase la mañana.
- Un paso más en tu camino / Tu siguiente lección está lista. ¿La empiezas?
- Practica con el banco 5puntos / Diez preguntas al azar de tu área más débil, sin vidas ni tiempo.
- Hoy cuenta / Pocos minutos al día hacen la diferencia en el Saber.

**Variante 1 (más directa):**
- Tu lección de hoy / Cinco minutos bastan para avanzar en el Saber.
- Empieza con una pregunta / Responde y suma XP antes de que se te pase la mañana.
- Siguiente paso listo / Tu lección te espera. ¿La empiezas ahora?
- Practica tu área débil / Diez preguntas al azar, sin vidas ni cronómetro.
- Cada día cuenta / Unos minutos diarios marcan la diferencia.

**Variante 2 (más cercana):**
- Buenos días, tu reto te espera / Una lección corta ya te acerca al examen.
- Pregunta para empezar / Entra, responde y gana XP esta mañana.
- Un paso más / Tu siguiente lección está lista. ¿La abres?
- Banco 5puntos / Diez preguntas de tu área más débil, sin presión.
- Hoy suma / Pocos minutos al día mejoran tu resultado en el Saber.

**Variante 3 (más motivadora):**
- Tu camino continúa / Una lección de 5 minutos suma para tu examen.
- Pregunta del día / Responde ahora y gana XP antes de que avance la mañana.
- Listo para el siguiente paso / Tu lección está preparada. ¿La empiezas?
- Fortalece tu área débil / Diez preguntas al azar, sin vidas ni tiempo.
- Cada minuto cuenta / La constancia diaria hace la diferencia en el Saber.

### Media
**Actuales:**
- Un respiro para aprender / Cinco preguntas y vuelves a lo tuyo con otra energía.
- ¿Ya hiciste tu lección de hoy? / Aún estás a tiempo de sumar XP y mantener tu ritmo.
- Tu liga te está mirando / Gana XP ahora y sube posiciones esta semana.

**Variante 1:**
- Un respiro para practicar / Cinco preguntas y vuelves con más energía.
- ¿Ya hiciste tu lección? / Aún puedes sumar XP y mantener tu ritmo.
- Tu liga se mueve / Gana XP ahora y mejora tu posición esta semana.

**Variante 2:**
- Pausa para aprender / Cinco preguntas y regresas con otra actitud.
- Tu lección de hoy / Todavía estás a tiempo de sumar XP.
- La liga espera / Suma XP ahora y no te quedes atrás.

**Variante 3:**
- Un momento para ti / Cinco preguntas y vuelves renovado.
- ¿Completaste tu lección? / Aún puedes ganar XP y seguir tu ritmo.
- Tu liga te observa / Gana XP y sube posiciones esta semana.

### Almuerzo
**Actuales:**
- Después del almuerzo, una lección / Diez minutos de práctica suman más de lo que parece.
- Repaso rápido / Revisa una pregunta que fallaste y quédate con la explicación.
- Pregunta de la hora / Entra, responde y gana monedas para la tienda.

**Variante 1:**
- Después de comer, una lección / Diez minutos de práctica suman bastante.
- Repaso rápido / Mira una pregunta que fallaste y aprende de ella.
- Pregunta del mediodía / Responde y gana monedas para la tienda.

**Variante 2:**
- Almuerzo y práctica / Diez minutos suman más de lo que crees.
- Revisa un error / Mira una pregunta fallida y quédate con la explicación.
- Pregunta de la hora / Entra, responde y suma monedas.

**Variante 3:**
- Una lección después del almuerzo / Diez minutos de práctica hacen diferencia.
- Repaso express / Revisa una pregunta que fallaste y aprende.
- Pregunta del mediodía / Responde ahora y gana monedas.

### Tarde
**Actuales:**
- 5 minutos cuentan / Haz una lección corta y avanza en tu camino.
- Repasa tus errores / Tu cuadernillo de errores tiene preguntas por dominar.
- Tu liga se mueve / Gana XP hoy para no quedarte atrás esta semana.
- Pausa activa para tu cerebro / Una ronda de tarjetas: 15 preguntas, sin vidas.

**Variante 1:**
- Cinco minutos bastan / Una lección corta te hace avanzar.
- Repasa tus errores / El cuadernillo tiene preguntas para dominar.
- La liga avanza / Gana XP hoy para no quedarte atrás.
- Pausa activa / Una ronda de tarjetas: 15 preguntas sin vidas.

**Variante 2:**
- 5 minutos importan / Completa una lección corta y suma.
- Domina tus errores / Revisa el cuadernillo y mejora.
- Tu liga se mueve / Suma XP para mantener tu posición.
- Activa tu cerebro / Ronda de tarjetas: 15 preguntas sin presión.

**Variante 3:**
- Cada minuto cuenta / Una lección corta avanza tu camino.
- Repasa lo que fallaste / El cuadernillo te ayuda a mejorar.
- No te quedes atrás / Gana XP hoy en tu liga.
- Pausa inteligente / 15 preguntas de tarjetas, sin vidas.

### Racha
**Actuales:**
- Tu racha de {n} días está en peligro / Quedan pocas horas: completa una lección para conservarla.
- No pierdas tus {n} días seguidos / Una lección rápida basta para mantener la racha.

**Variante 1:**
- Tu racha de {n} días peligra / Quedan pocas horas: completa una lección para conservarla.
- No pierdas {n} días seguidos / Una lección rápida mantiene tu racha.

**Variante 2:**
- Racha de {n} días en riesgo / Completa una lección ahora para no perderla.
- Conserva tus {n} días / Una lección corta basta para seguir la racha.

**Variante 3:**
- Tu racha de {n} días puede caer / Quedan pocas horas: haz una lección para salvarla.
- No sueltes tus {n} días / Una lección rápida te mantiene en racha.

## Recomendación

Las variantes 1 y 2 mantienen el tono actual y son más limpias. Claude puede elegir o combinar según el estilo del juego.

No se modificó ningún archivo de código. Solo este documento de propuesta.
