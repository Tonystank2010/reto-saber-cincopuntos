# -*- coding: utf-8 -*-
"""Pre-procesamiento del banco RAW (el dataset grande, ej. el de 10.090 preguntas).

Recibe el JSON crudo del banco externo (lista de preguntas con claves como
id_pregunta/id, enunciado/question, opciones (dict A-D o lista),
respuesta_correcta/answer, examen, tipo_modulo, modulo_materia,
grupo_referencia, competencia, afirmacion, evidencia, nivel_dificultad y
justificacion), corrige codificacion y artefactos de OCR, estandariza las
opciones A/B/C/D, valida la estructura y marca banderas:

  FLAG_NO_KEY           respuesta vacia o fuera de A/B/C/D
  FLAG_MISSING_OPTION   falta alguna opcion A, B, C o D (o llega vacia)
  FLAG_SHORT_TEXT       enunciado de menos de 15 caracteres
  FLAG_DUP_ID           id_pregunta repetido (extra, para la auditoria)
  FLAG_DUP_ENUNCIADO    enunciado igual a otro del mismo examen (extra)

Uso:
    python3 python/procesar_banco_mistral.py --entrada banco_preguntas_raw.json
    python3 python/procesar_banco_mistral.py --entrada <ruta> --salida <ruta> --log <ruta>

Por defecto escribe `contenido/banco_10090_limpio.json` y
`contenido/log_limpieza_mistral.txt` (zona de borradores donde trabaja
Freebuff). No usa el nombre `banco_preliminar_limpio.json` para no pisar la
salida del validador del repositorio (`python/validar_estructura.py`).

El archivo de entrada NUNCA se modifica.
"""

from __future__ import annotations

import argparse
import json
import os
import re
from collections import Counter
from datetime import date

LETRAS = ("A", "B", "C", "D")

# ---------------------------------------------------------------------
# Mapeo de mojibake (UTF-8 leido como Latin-1) y artefactos tipicos.
# Se reemplaza de la cadena mas larga a la mas corta para que pares
# completos (ej. "â€œ") no queden a medio arreglar por un prefijo (ej. "â€").
# ---------------------------------------------------------------------
REEMPLAZOS_ENCODING = {
    "Ã¡": "á", "Ã©": "é", "Ã­": "í", "Ã³": "ó", "Ãº": "ú",
    "Ã": "Á", "Ã‰": "É", "Ã\x8d": "Í", "Ã“": "Ó", "Ãš": "Ú",
    "Ã±": "ñ", "Ã\x91": "Ñ",
    "â€œ": '"', "â€\x9d": '"', "â€˜": "'", "â€™": "'",
    "â€“": "-", "â€”": "-", "â€¦": "...", "â€": '"',
    "Â¿": "¿", "Â¡": "¡", "Â«": "«", "Â»": "»", "Â°": "°",
    "\xa0": " ",        # espacio duro (nbsp)
    "\\xa0": " ",       # el mismo, escrito como texto (literal \xa0)
}


def corregir_encoding_y_ocr(texto: str) -> str:
    """Corrige mojibake y artefactos de OCR; colapsa espacios y saltos."""
    if not isinstance(texto, str):
        return ""
    for mal in sorted(REEMPLAZOS_ENCODING, key=len, reverse=True):
        texto = texto.replace(mal, REEMPLAZOS_ENCODING[mal])
    # Comillas y guiones tipograficos a rectos
    texto = re.sub(r'["\u201c\u201d\u00ab\u00bb]', '"', texto)
    texto = re.sub(r"['\u2018\u2019`]", "'", texto)
    texto = re.sub(r"[\u2013\u2014\u2010\u2015\u2212]", "-", texto)
    texto = texto.replace("\u2026", "...")
    # Espacios multiples y saltos redundantes
    texto = re.sub(r"[ \t]+", " ", texto)
    texto = re.sub(r"\n\s*\n+", "\n\n", texto)
    return texto.strip()


def _opciones_limpias(opciones_raw):
    """Devuelve (dict {A..D: texto}, banderas de opciones)."""
    opciones = {}
    if isinstance(opciones_raw, dict):
        for letra in LETRAS:
            val = opciones_raw.get(letra) or opciones_raw.get(letra.lower()) or ""
            if isinstance(val, (dict, list)):
                val = val.get("texto") if isinstance(val, dict) else (val[0] if val else "")
            opciones[letra] = corregir_encoding_y_ocr(str(val))
    elif isinstance(opciones_raw, list):
        for i, val in enumerate(opciones_raw[:4]):
            if isinstance(val, dict):
                val = val.get("texto", val.get("t", ""))
            opciones[LETRAS[i]] = corregir_encoding_y_ocr(str(val))
    vacias = [k for k in LETRAS if not opciones.get(k)]
    banderas = []
    if vacias:
        banderas.append("FLAG_MISSING_OPTION")
    return opciones, banderas


def procesar_banco_mistral(input_path: str, output_path: str, log_path: str):
    print(f"[Mistral Code] Cargando banco desde: {input_path}...")
    if not os.path.exists(input_path):
        print(f"Error: el archivo {input_path} no existe.")
        return 2
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        try:
            datos_raw = json.load(f)
        except Exception as e:
            print(f"Error al leer JSON: {e}")
            return 2
    if not isinstance(datos_raw, list):
        print("Error: se esperaba una lista de preguntas en el JSON.")
        return 2

    print(f"Total de preguntas cargadas: {len(datos_raw)}")
    banco_limpio = []
    conteo_flags: Counter = Counter()
    vistos_id: Counter = Counter()
    vistos_enun: Counter = Counter()

    for idx, item in enumerate(datos_raw, 1):
        flags = []

        # 1) ID (si no trae, se asigna uno estable por posicion)
        id_pregunta = item.get("id_pregunta") or item.get("id") or f"Q-{idx:05d}"
        id_pregunta = str(id_pregunta)

        # 2) Enunciado
        enunciado = corregir_encoding_y_ocr(item.get("enunciado") or item.get("question") or item.get("p") or "")
        if not enunciado or len(enunciado) < 15:
            flags.append("FLAG_SHORT_TEXT")

        # 3) Contexto (opcional)
        contexto = corregir_encoding_y_ocr(item.get("contexto") or item.get("context") or "")

        # 4) Opciones A/B/C/D
        opciones, banderas_op = _opciones_limpias(item.get("opciones") or item.get("options") or {})
        flags.extend(banderas_op)

        # 5) Clave de respuesta
        raw_key = str(item.get("respuesta_correcta") or item.get("answer") or item.get("k") or "").strip().upper()
        if raw_key in LETRAS:
            respuesta_correcta = raw_key
        else:
            respuesta_correcta = ""
            flags.append("FLAG_NO_KEY")

        # 6) Duplicados (segunda pasada al final; aqui solo se cuentan)
        vistos_id[id_pregunta] += 1
        if enunciado:
            vistos_enun[(item.get("examen") or item.get("examen", "Saber 11°"), enunciado)] += 1

        conteo_flags.update(flags)

        banco_limpio.append({
            "id_pregunta": id_pregunta,
            "examen": item.get("examen", "Saber 11°"),
            "tipo_modulo": item.get("tipo_modulo", item.get("modulo", "Genérico")),
            "modulo_materia": item.get("modulo_materia", item.get("area", "Sin Clasificar")),
            "grupo_referencia": item.get("grupo_referencia", "General"),
            "competencia": item.get("competencia", item.get("c", "")),
            "afirmacion": item.get("afirmacion", ""),
            "evidencia": item.get("evidencia", ""),
            "nivel_dificultad": item.get("nivel_dificultad", item.get("d", "Medio")),
            "enunciado": enunciado,
            "contexto": contexto if contexto else None,
            "opciones": opciones,
            "respuesta_correcta": respuesta_correcta,
            "justificacion": item.get("justificacion", item.get("x", None)),
            "estado_evaluacion": "Preprocesado_Mistral",
            "flags": flags,
        })

    # Duplicados: se marcan despues de contar todos
    for q in banco_limpio:
        if vistos_id[q["id_pregunta"]] > 1:
            q["flags"].append("FLAG_DUP_ID")
            conteo_flags["FLAG_DUP_ID"] += 1
        clave = (q["examen"], q["enunciado"])
        if q["enunciado"] and vistos_enun[clave] > 1:
            q["flags"].append("FLAG_DUP_ENUNCIADO")
            conteo_flags["FLAG_DUP_ENUNCIADO"] += 1

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f_out:
        json.dump({
            "generado": date.today().isoformat(),
            "script": "python/procesar_banco_mistral.py",
            "entrada": input_path,
            "totales": {
                "preguntas": len(banco_limpio),
                "por_bandera": dict(sorted(conteo_flags.items())),
                "sin_bandera": sum(1 for q in banco_limpio if not q["flags"]),
                "por_examen": dict(sorted(Counter(q["examen"] for q in banco_limpio).items())),
            },
            "preguntas": banco_limpio,
        }, f_out, ensure_ascii=False, indent=2)
        f_out.write("\n")

    os.makedirs(os.path.dirname(os.path.abspath(log_path)), exist_ok=True)
    log = [
        "--- LOG DE PRE-PROCESAMIENTO MISTRAL CODE ---",
        f"Fecha: {date.today().isoformat()}",
        f"Entrada: {input_path}",
        f"Total preguntas procesadas: {len(banco_limpio)}",
        f"Preguntas sin advertencias: {sum(1 for q in banco_limpio if not q['flags'])}",
        "",
        "Resumen de banderas identificadas:",
    ]
    for f_name, f_count in sorted(conteo_flags.items()):
        log.append(f" - {f_name}: {f_count} ítems")
    with open(log_path, "w", encoding="utf-8") as f_log:
        f_log.write("\n".join(log) + "\n")

    print("Preprocesamiento completado exitosamente.")
    print(f"Salida guardada en: {output_path}")
    print(f"Reporte de banderas en: {log_path}")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description="Pre-procesamiento del banco RAW (dataset externo).")
    ap.add_argument("--entrada", default="banco_preguntas_raw.json",
                    help="JSON crudo del banco externo (lista de preguntas)")
    ap.add_argument("--salida", default=os.path.join("contenido", "banco_10090_limpio.json"),
                    help="JSON limpio de salida")
    ap.add_argument("--log", default=os.path.join("contenido", "log_limpieza_mistral.txt"),
                    help="Log de banderas")
    args = ap.parse_args(argv)
    return procesar_banco_mistral(args.entrada, args.salida, args.log)


if __name__ == "__main__":
    raise SystemExit(main())
