# Pre-procesamiento y limpieza del banco de preguntas

Scripts en Python para la limpieza sintactica, estandarizacion de caracteres
y validacion estructural del banco de preguntas (Saber 11, Saber Pro y Saber
TyT) antes de la auditoria cualitativa de Freebuff y la integracion de
Claude Code.

## Que hace cada script

### `clean_text.py` — limpieza de texto (solo normalizaciones seguras)

- Corrige mojibake tipico (UTF-8 leido como Latin-1: `Ã©` -> `é`).
- Unicode NFC (tildes compuestas -> simples).
- Quita caracteres no imprimibles, de control y de ancho cero; conserva
  los saltos de linea (los tabuladores y espacios multiples se colapsan a
  un solo espacio).
- Normaliza comillas tipograficas a comillas rectas, guiones raros a `-` y
  elipsis a `...`.
- Vinetas tipograficas al inicio de linea -> `- `.
- Espacios duros (nbsp), espacios dobles, espacios finales y saltos en exceso.

No cambia el contenido: no borra palabras, no reordena, no traduce.
Las fuentes originales NUNCA se modifican (solo lectura; la salida es nueva).

Uso standalone sobre cualquier archivo JSON:

```bash
python3 python/clean_text.py <entrada.json> <salida.json>
```

### `validar_estructura.py` — validacion estructural y salida en lote

Toma todas las preguntas disponibles en el repositorio (4 fuentes), las
limpia con `clean_text.py`, valida la estructura y genera:

- `contenido/banco_preliminar_limpio.json` — banco unificado y normalizado,
  con metadata y el campo `flags` por pregunta.
- `contenido/banco_preliminar_informe.txt` — resumen por fuente, por examen
  y por bandera, con hasta 5 ejemplos de cada bandera.

```bash
python3 python/validar_estructura.py                       # bancos del repo
python3 python/validar_estructura.py --entrada <ruta.json> # dataset externo
```

## Banderas de error

| Bandera | Significado |
| --- | --- |
| `FLAG_NO_KEY` | Pregunta sin opcion correcta marcada (respuesta vacia o fuera de A/B/C/D). |
| `FLAG_MISSING_OPTION` | No tiene exactamente 4 opciones, o no son A, B, C y D en orden. |
| `FLAG_SHORT_TEXT` | Enunciado (con su contexto, si tiene) de menos de 15 caracteres. |
| `FLAG_DUP_ID` | Identificador repetido DENTRO de la misma fuente. |
| `FLAG_DUP_ENUNCIADO` | Enunciado identico a otro de la MISMA fuente y examen. |

Notas:

- Las preguntas repetidas ENTRE fuentes no se marcan como error: el banco del
  juego (`public/juego/banco-rs68.js`) consolida las demas fuentes, asi que su
  repeticion es esperada. Se informa como dato (`repetidas_entre_fuentes` en
  los totales del JSON y del informe).
- `FLAG_SHORT_TEXT` usa el enunciado efectivo = contexto + enunciado, porque
  en `contenido/banco-original/banco.json` varias preguntas comparten el
  contexto del bloque.

## Formato del dataset de 10.090 preguntas

El dataset completo (10.090 preguntas) NO esta en el repositorio; en el repo
hay 4.210 preguntas repartidas en 4 fuentes. Cuando el dataset completo este
disponible, correr:

```bash
python3 python/validar_estructura.py --entrada ruta/al/dataset.json
```

Formatos aceptados (el cargador los detecta solo):

1. Lista de items.
2. Diccionario `examen -> lista de items`.

Cada item puede venir en cualquiera de estas formas (se normalizan al
esquema comun `enunciado / contexto / opciones / respuesta / explicacion`):

- Claves largas: `id`, `examen`, `area`, `nivel`, `competencia`,
  `enunciado`, `contexto`, `opciones` (texto o `{id, texto, why}`),
  `respuesta`, `explicacion`.
- Claves compactas (como en `contenido/banco-original/banco.json` y los
  lotes): `e` (enunciado), `o` (opciones), `k` (clave/respuesta),
  `x` (explicacion), `a` (area), `c` (competencia), `d` (dificultad),
  `p` (pregunta/enunciado), `ctx` (contexto).

La salida sobrescribe `contenido/banco_preliminar_limpio.json` y
`contenido/banco_preliminar_informe.txt`; el dataset de entrada no se toca.

## Resultado de la corrida del 2026-12-13 (bancos del repo, 4.210 preguntas)

- `FLAG_NO_KEY`: 0
- `FLAG_MISSING_OPTION`: 0
- `FLAG_SHORT_TEXT`: 0
- `FLAG_DUP_ID`: 0
- `FLAG_DUP_ENUNCIADO`: 673 (plantillas repetidas dentro de la misma fuente;
  ejemplo: 24 preguntas de Saber Pro / TyT comparten el enunciado «Cual de
  estas afirmaciones es una opinion?» y se diferencian solo por sus opciones
  — son candidatas para revision de Freebuff)
- Sin bandera: 3.537
- Repetidas entre fuentes (informativo): 660

## Reglas respetadas

- No se tocan las preguntas listadas en
  `docs/planeacion/HOJA-REVISION-BANCO.md` (las fuentes se leen, no se
  editan).
- Sin secretos ni datos personales en las salidas.
