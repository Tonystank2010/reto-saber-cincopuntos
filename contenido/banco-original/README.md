# Banco original de preguntas estilo Saber

Autores: Samuel y Sergio · Titular: 5PUNTOS SAS · Versión 1.0 (2 de diciembre de 2026)

**Documento para leer o registrar:** [`Banco-original-600-preguntas.pdf`](Banco-original-600-preguntas.pdf)
(112 páginas; la misma versión en HTML: `Banco-original-600-preguntas.html`).

## Qué contiene

- **600 preguntas originales** de selección múltiple con única respuesta, cada una con clave,
  explicación y competencia evaluada. Siguen el esquema de formulación de las pruebas Saber,
  pero no reproducen, adaptan ni parafrasean preguntas, textos ni claves del Icfes y no usan
  su marca.
- **Reparto igualitario:** 200 por prueba (Saber 11, Saber TyT y Saber Pro) y 40 por área.

| Prueba | Áreas (40 cada una) |
|---|---|
| Saber 11 | Lectura Crítica, Matemáticas, Sociales y Ciudadanas, Ciencias Naturales, Inglés |
| Saber TyT | Lectura Crítica, Razonamiento Cuantitativo, Competencias Ciudadanas, Comunicación Escrita, Inglés |
| Saber Pro | Lectura Crítica, Razonamiento Cuantitativo, Competencias Ciudadanas, Comunicación Escrita, Inglés |

- **Cinco áreas de mejora** (marketing, enganche visual e interacción, dentro y fuera de la
  plataforma), cada una con un prompt listo para copiar.

## Control de originalidad

`construir.cjs` compara cada pregunta con las 137 preguntas oficiales guardadas en
`docs/material-oficial/preguntas-oficiales.json` y falla si alguna supera una similitud de
vocabulario de 0,20 (índice de Jaccard). Similitud máxima actual: 0,18.

**Pendiente en el juego:** `public/juego/Reto-Saber.html` todavía incluye 78 preguntas tomadas
de cuadernillos oficiales (módulo `v56-material-oficial`, «Clave oficial del Icfes»). Deben
retirarse y, si se quiere, reemplazarse por este banco.

## Archivos

| Archivo | Uso |
|---|---|
| `saber11/*.json`, `saber-tyt/*.json`, `saber-pro/*.json` | Fuente editable, un archivo por área |
| `mejoras.json` | Las 5 áreas de mejora y sus prompts |
| `banco.json` | Banco consolidado con ids (`S11-LC-001` …), opciones ya ordenadas y claves |
| `construir.cjs` | Valida, reparte las claves A–D, revisa originalidad y genera HTML y PDF |

Para regenerar después de editar un JSON:

```bash
node contenido/banco-original/construir.cjs
```
