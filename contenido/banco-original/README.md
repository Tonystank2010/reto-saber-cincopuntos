# Banco original de preguntas estilo Saber

Autores: Samuel y Sergio · Titular: 5PUNTOS SAS · Versión 2.0 (2 de diciembre de 2026)

**Documento para leer o registrar:** [`Banco-original-preguntas-Saber.pdf`](Banco-original-preguntas-Saber.pdf)
(la misma versión en HTML: `Banco-original-preguntas-Saber.html`).

## Qué contiene

- **900 preguntas originales** de selección múltiple con única respuesta, cada una con clave,
  explicación y competencia: 300 por prueba (Saber 11, Saber TyT y Saber Pro).
  - 600 del banco base (40 por área).
  - 300 de ampliación (100 por prueba; 20 por área) diseñadas según las guías de orientación: textos
    discontinuos, reparto por competencias y las siete partes del módulo de Inglés.
- **20 consignas de Comunicación Escrita** (10 TyT y 10 Pro) con rúbrica de planteamiento,
  organización y forma de la expresión.
- **En qué consiste cada examen:** número de preguntas, duración y competencias según las guías.
- **Cinco áreas de mejora** con un prompt listo para copiar cada una.

## Originalidad

Se revisaron contra 153 documentos descargados del sitio del Icfes (13 cuadernillos, guías,
marcos, infografías y niveles de desempeño): el banco original, las 10.003 preguntas de las
plantillas del juego, las 585 preguntas de `public/juego/banco-rs68.js` y el resto del juego.
Ninguna tiene coincidencias de 8 palabras seguidas con el material oficial. El único contenido
copiado era el módulo v56 del juego (78 preguntas), que se retiró. Detalle en `auditoria-resumen.json`
y en la sección 2 del PDF.

Para repetir la auditoría hay que descargar de nuevo los PDF del Icfes (no se guardan en el
repositorio), extraer su texto con `pdftotext` y correr:

```bash
node tools/auditoria-originalidad.cjs CARPETA_CON_LOS_TXT n=8
```

## En el juego

La pestaña Repaso tiene la tarjeta **Banco 5puntos**: el estudiante elige examen y área y practica
10 preguntas al azar. Los datos están en `public/juego/banco-original.js`, que genera
`construir.cjs` y que el juego descarga solo al abrir la práctica.

## Archivos

| Archivo | Uso |
|---|---|
| `saber11/`, `saber-tyt/`, `saber-pro/` | Fuente editable: `<area>.json` (base) y `ampliacion-<area>.json` |
| `consignas-escritura.json` | Consignas y rúbrica de Comunicación Escrita |
| `mejoras.json` | Las 5 áreas de mejora y sus prompts |
| `auditoria-resumen.json` | Resultados de la verificación de originalidad |
| `banco.json` | Banco consolidado con ids, opciones ordenadas y claves |
| `construir.cjs` | Valida, reparte claves, genera PDF, HTML y `public/juego/banco-original.js` |

Para regenerar después de editar un JSON:

```bash
node contenido/banco-original/construir.cjs
```

Después hay que sincronizar las copias del juego (`node tools/sincronizar-copias.cjs`) y subir
la versión del service worker en `public/sw.js`.
