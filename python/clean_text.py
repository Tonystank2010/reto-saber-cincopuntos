# -*- coding: utf-8 -*-
"""Limpieza de texto del banco de preguntas de Reto 5aber (13-dic-2026).

Que hace (solo normalizaciones seguras, nunca cambia el contenido):
  - Corrige artefactos de codificacion UTF-8 mal interpretado (mojibake: "Ã©" -> "é").
  - Unicode NFC (tildes compuestas -> simples).
  - Quita caracteres no imprimibles y de ancho cero; conserva los saltos de linea
    (los tabuladores y espacios multiples se colapsan a un solo espacio).
  - Normaliza comillas tipograficas a comillas rectas, guiones raros a "-" y elipsis a "...".
  - Vinetas tipograficas al inicio de linea -> "- ".
  - Espacios dobles, espacios finales de linea, espacios duros (nbsp) y saltos en exceso.

Este modulo no lee ni escribe archivos por si solo: las funciones las usa
`validar_estructura.py` (que arma `banco_preliminar_limpio.json`). Tambien se
puede correr directo sobre un archivo JSON para limpiar TODAS sus cadenas:

    python3 python/clean_text.py <entrada.json> <salida.json>
"""

from __future__ import annotations

import json
import sys
import unicodedata

# ---- mojibake tipico de UTF-8 leido como Latin-1 (solo reemplazos seguros) ----
MOJIBAKE = {
    "Ã": "Á",
    "Ã©": "é",
    "Ã­": "í",
    "Ã³": "ó",
    "Ãº": "ú",
    "Ã¡": "á",
    "Ã±": "ñ",
    "Ã": "Ñ",
    "Ã¼": "ü",
    "Â¿": "¿",
    "Â¡": "¡",
    "Â«": "«",
    "Â»": "»",
    "Â°": "°",
    "â€™": "'",
    "â€œ": '"',
    "â€\x9d": '"',
    "â€“": "-",
    "â€”": "-",
    "â€¦": "...",
}

# caracteres invisibles / de control que no aportan nada en un enunciado
INVISIBLES = [
    "\u200b", "\u200c", "\u200d", "\u200e", "\u200f",  # ancho cero y marcas
    "\ufeff", "\u00ad",                                  # BOM y guion blando
    "\u2028", "\u2029",                                  # separadores de linea unicode
]

VIÑETAS = "•●◦▪○·"

COMILLAS = {"\u201c": '"', "\u201d": '"', "\u201e": '"', "\u201f": '"',
            "\u2018": "'", "\u2019": "'", "\u201a": "'", "`": "'"}
GUIONES = {"\u2013": "-", "\u2014": "-", "\u2010": "-", "\u2011": "-",
           "\u2015": "-", "\u2212": "-"}


def limpiar(texto):
    """Devuelve `texto` normalizado. Cualquier otro tipo pasa sin cambio."""
    if not isinstance(texto, str):
        return texto
    s = texto
    # 1) mojibake (antes de NFC: los pares latin-1 se ven mejor sin descomponer)
    if ("Ã" in s) or ("Â" in s) or ("â€" in s):
        for mal, bien in MOJIBAKE.items():
            s = s.replace(mal, bien)
    # 2) forma canonica
    s = unicodedata.normalize("NFC", s)
    # 3) invisibles y de control (se conservan \n y \t)
    for ch in INVISIBLES:
        s = s.replace(ch, "")
    s = "".join(c for c in s
                if c in ("\n", "\t") or (ord(c) >= 32 and unicodedata.category(c)[0] != "C"))
    # 4) espacios duros y de ancho especial
    s = s.replace("\u00a0", " ").replace("\u202f", " ").replace("\u2009", " ")
    # 5) comillas, guiones y elipsis
    for mal, bien in COMILLAS.items():
        s = s.replace(mal, bien)
    for mal, bien in GUIONES.items():
        s = s.replace(mal, bien)
    s = s.replace("…", "...")
    # 6) vinetas al inicio de linea
    lineas = []
    for linea in s.split("\n"):
        t = linea.lstrip()
        if t and t[:1] in VIÑETAS:
            t = "- " + t[1:].lstrip()
        lineas.append(t.rstrip())
    s = "\n".join(lineas)
    # 7) espacios repetidos y saltos en exceso
    s = "\n".join(" ".join(linea.split()) if linea.split() else "" for linea in s.split("\n"))
    while "\n\n\n" in s:
        s = s.replace("\n\n\n", "\n\n")
    return s.strip()


def limpiar_profundo(x):
    """Limpia recursivamente todas las cadenas de una estructura JSON."""
    if isinstance(x, str):
        return limpiar(x)
    if isinstance(x, list):
        return [limpiar_profundo(v) for v in x]
    if isinstance(x, dict):
        return {k: limpiar_profundo(v) for k, v in x.items()}
    return x


def main(argv):
    if len(argv) != 3:
        print("Uso: python3 python/clean_text.py <entrada.json> <salida.json>")
        return 2
    with open(argv[1], encoding="utf-8") as f:
        datos = json.load(f)
    limpio = limpiar_profundo(datos)
    with open(argv[2], "w", encoding="utf-8") as f:
        json.dump(limpio, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"OK: {argv[1]} -> {argv[2]} (cadenas normalizadas)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
