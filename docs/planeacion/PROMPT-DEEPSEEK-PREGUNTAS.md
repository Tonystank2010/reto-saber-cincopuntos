# Prompt para redactar preguntas con una IA sin conectores (DeepSeek, Gemini, etc.)

Cómo usarlo: copia el bloque, cambia **TEMA** y **ÁREA**, pégalo en la IA y trae el resultado a Claude, que lo revisa y lo pasa al banco. Un tema por mensaje (gasta menos).

```
Eres redactor de preguntas originales estilo Saber 11 de Colombia, en español.
Reglas:
- Preguntas ORIGINALES. No copies ni parafrasees preguntas reales del Icfes. No uses la marca Icfes.
- No uses nombres de personas reales ni de estudiantes.
- 4 opciones (A, B, C, D), una sola correcta, las otras con error típico creíble.
- La respuesta correcta debe ir en posiciones distintas (no siempre A).
- Dificultad mixta: 2 fáciles, 2 medias, 1 difícil.
- Matemáticas: números sencillos, sin calculadora.
- Explica en 1 o 2 frases por qué la correcta lo es.
Escribe 5 preguntas para: ÁREA = <área>, TEMA = <tema>.
Devuelve SOLO un arreglo JSON, sin texto extra, con esta forma exacta:
[{"a":"<área>","c":"<tema>","e":"<enunciado>","o":["<A>","<B>","<C>","<D>"],"k":"A","x":"<explicación>"}]
(k es la letra de la opción correcta: A, B, C o D; "o" va en el orden A, B, C, D.)
Ejemplo del formato (no lo repitas):
{"a":"Matemáticas","c":"Porcentajes","e":"Una camisa cuesta $80.000 y tiene un descuento del 25 %. ¿Cuánto se paga?","o":["$60.000","$55.000","$65.000","$75.000"],"k":"A","x":"80.000 × 0,75 = 60.000."}
```

## Para Lectura Crítica e Inglés (con texto)
Añade al prompt: "Incluye el campo `ctx` con un texto original de 80 a 150 palabras (para Inglés, en inglés) y haz las 5 preguntas sobre ese texto."

## Antes de publicar
1. Claude revisa formato, duplicados, nombres y que la respuesta sea correcta.
2. Un docente revisa el contenido.
3. Solo entonces se pasa al banco.

Temas prioritarios: ver `COBERTURA-TEMAS-SABER11.md`.
