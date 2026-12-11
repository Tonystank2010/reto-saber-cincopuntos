# Prompt para redactar preguntas con una IA sin conectores (DeepSeek, Gemini, etc.)

Cómo usarlo: copia el bloque, cambia **TEMA** y **ÁREA**, pégalo en la IA y trae el resultado a Claude, que lo revisa y lo pasa al banco. Un tema por mensaje (gasta menos).

```
Eres redactor de preguntas originales estilo Saber 11 de Colombia, en español.
Reglas:
- Preguntas ORIGINALES. No copies ni parafrasees preguntas reales del Icfes. No uses la marca Icfes.
- No uses nombres de personas reales ni de estudiantes.
- 4 opciones (A, B, C, D), una sola correcta; las otras con error típico creíble.
- Distribuye la clave: entre las 5 preguntas debe haber al menos una A, una B, una C y una D.
- La opción correcta no debe ser sistemáticamente la más larga ni la más específica.
- Dificultad: 2 fáciles (un solo paso), 2 medias (dos pasos), 1 difícil (varios pasos o interpretación).
- Matemáticas: números sencillos, resultados enteros o con un decimal, sin raíces no exactas, sin calculadora.
- Inglés: nivel A2 a B1; las opciones no deben resolverse solo por eliminación gramatical trivial.
- Explica en 1 o 2 frases por qué la correcta lo es.
Escribe 5 preguntas para: ÁREA = <área>, TEMA = <tema>.
Devuelve SOLO un arreglo JSON, sin texto extra:
[{"a":"<área>","c":"<tema>","d":"facil|media|dificil","e":"<enunciado>","o":["<A>","<B>","<C>","<D>"],"k":"A","x":"<explicación>"}]
(k = letra de la opción correcta; "o" en orden A, B, C, D.)
El siguiente ejemplo es SOLO ilustrativo del formato; NO lo repitas ni lo incluyas:
{"a":"Matemáticas","c":"Porcentajes","d":"facil","e":"Una camisa cuesta $80.000 y tiene un descuento del 25 %. ¿Cuánto se paga?","o":["$60.000","$55.000","$65.000","$75.000"],"k":"A","x":"80.000 × 0,75 = 60.000."}
```

## Para Lectura Crítica e Inglés (con texto)
Añade al prompt: "Incluye el campo `ctx` con un texto original de 80 a 150 palabras (para Inglés, en inglés) y haz las 5 preguntas sobre ese texto."

## Antes de publicar
Lista que sigue Claude con cada lote:
- [ ] JSON válido, 5 objetos, sin texto extra.
- [ ] `k` es A, B, C o D y `o[k]` es de verdad la correcta.
- [ ] Hay al menos una clave A, una B, una C y una D.
- [ ] Sin nombres reales ni marca Icfes.
- [ ] Sin duplicados contra el banco existente.
- [ ] Matemáticas: cálculo verificado a mano.
- [ ] Si hay `ctx`: 80 a 150 palabras, original, y las preguntas se responden solo con el texto.
- [ ] La correcta no es sistemáticamente la más larga.

Después:
1. Claude pasa el lote al formato del banco (el campo `d` solo sirve para revisar y no se guarda).
2. Un docente revisa el contenido.
3. Solo entonces se pasa al banco.

Validador automático (sin gastar créditos): `node tools/validar-lote.cjs lote.json` revisa formato, reparto de claves, marca Icfes, nombres, duplicados y parecidos contra los dos bancos.

Temas prioritarios: ver `COBERTURA-TEMAS-SABER11.md`.
