# -*- coding: utf-8 -*-
"""Validacion estructural y preparacion del banco de preguntas (13-dic-2026).

Toma TODAS las preguntas disponibles en el repositorio, limpia su texto con
`clean_text.py`, valida la estructura y entrega:

  - contenido/banco_preliminar_limpio.json  (banco unificado, listo para
    auditoria cualitativa de Freebuff e integracion de Claude Code)
  - contenido/banco_preliminar_informe.txt  (resumen y ejemplos por bandera)

Banderas pedidas:
  FLAG_NO_KEY          pregunta sin opcion correcta marcada (respuesta vacia o
                       fuera de A/B/C/D)
  FLAG_MISSING_OPTION  faltan opciones o no son exactamente A, B, C y D
  FLAG_SHORT_TEXT      enunciado (con su contexto, si tiene) de menos de 15 caracteres
Banderas extra (utiles para la auditoria, documentadas en python/README.md):
  FLAG_DUP_ID          identificador repetido DENTRO de la misma fuente
  FLAG_DUP_ENUNCIADO   enunciado identico a otro de la MISMA fuente y examen
  (las preguntas repetidas ENTRE fuentes no se marcan: el banco del juego
  consolida las demas fuentes, asi que su repeticion es esperada; se informa
  como dato en "repetidas_entre_fuentes")

Uso:
    python3 python/validar_estructura.py                       # todos los bancos del repo
    python3 python/validar_estructura.py --entrada <ruta.json> # un dataset grande externo
                                                               # (lista de items o dict examen->lista)
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import subprocess
import sys
from collections import Counter
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clean_text import limpiar  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUTA_SALIDA = os.path.join(RAIZ, "contenido", "banco_preliminar_limpio.json")
RUTA_INFORME = os.path.join(RAIZ, "contenido", "banco_preliminar_informe.txt")
LETRAS = ("A", "B", "C", "D")


# --------------------------------------------------------------------------
# Cargadores (uno por formato del repositorio). Devuelven listas de items ya
# convertidos al esquema comun: enunciado, contexto, opciones, respuesta...
# --------------------------------------------------------------------------

def _opciones_desde_lista(opciones, why_por_letra=None):
    """Acepta opciones como lista de textos o de objetos {id,texto[,why]}."""
    out = []
    for i, op in enumerate(opciones or []):
        letra = LETRAS[i] if i < len(LETRAS) else None
        if isinstance(op, str):
            out.append({"id": letra, "texto": op, "why": (why_por_letra or {}).get(letra, "")})
        elif isinstance(op, dict):
            out.append({
                "id": (op.get("id") or letra or "").strip().upper(),
                "texto": op.get("texto", op.get("t", "")),
                "why": op.get("why", op.get("explicacion", "")),
            })
    return out


def cargar_base_de_datos(ruta):
    """base-de-datos/banco-preguntas.json: {examen: [items con enunciado/opciones/respuesta]}."""
    with open(ruta, encoding="utf-8") as f:
        datos = json.load(f)
    items = []
    for examen, lista in datos.items():
        for it in lista or []:
            items.append({
                "id": it.get("id", ""),
                "examen": it.get("examen", examen),
                "area": it.get("area", ""),
                "nivel": it.get("nivel", ""),
                "competencia": it.get("competencia", ""),
                "enunciado": it.get("enunciado", ""),
                "contexto": "",
                "opciones": _opciones_desde_lista(it.get("opciones")),
                "respuesta": (it.get("respuesta") or "").strip().upper(),
                "explicacion": it.get("explicacion", ""),
                "fuente": "base-de-datos/banco-preguntas.json",
            })
    return items


def cargar_banco_juego(ruta_js):
    """public/juego/banco-rs68.js: extrae BANK y GENPRO con node (datos puros)."""
    script = (
        "const fs=require('fs');"
        f"let src=fs.readFileSync({json.dumps(ruta_js)},'utf8');"
        "const nombres=[...src.matchAll(/^const ([A-Z0-9_]+)\\s*=/gm)].map(m=>m[1]);"
        "const f=new Function(src+'; return {'+nombres.map(n=>n+':'+n).join(',')+'};');"
        "const v=f({});"
        "const salidas=(v.BANK||[]).concat(v.GENPRO||[]);"
        "process.stdout.write(JSON.stringify(salidas));"
    )
    crudo = subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True).stdout
    items = []
    for it in json.loads(crudo):
        items.append({
            "id": it.get("id", ""),
            "examen": it.get("examen", ""),
            "area": it.get("area", ""),
            "nivel": it.get("nivel", ""),
            "competencia": it.get("competencia", ""),
            "enunciado": it.get("enunciado", ""),
            "contexto": "",
            "opciones": _opciones_desde_lista(it.get("opciones")),
            "respuesta": (it.get("respuesta") or "").strip().upper(),
            "explicacion": it.get("explicacion", ""),
            "fuente": os.path.relpath(ruta_js, RAIZ),
        })
    return items


def cargar_banco_original(ruta):
    """contenido/banco-original/banco.json: prueba > areas > bloques (contexto compartido) > preguntas (e/o/k/x)."""
    with open(ruta, encoding="utf-8") as f:
        datos = json.load(f)
    items = []
    for prueba in datos.get("pruebas", []):
        examen = prueba.get("nombre", "")
        for area in prueba.get("areas", []):
            for bloque in area.get("bloques", []):
                contexto = bloque.get("contexto", "")
                for it in bloque.get("preguntas", []):
                    enun = it.get("enunciado", it.get("e", ""))
                    resp = (it.get("respuesta") or it.get("k") or "").strip().upper()
                    opciones = it.get("opciones", it.get("o", []))
                    items.append({
                        "id": it.get("id", ""),
                        "examen": examen,
                        "area": area.get("nombre", ""),
                        "nivel": it.get("nivel", ""),
                        "competencia": it.get("competencia", it.get("c", "")),
                        "enunciado": enun,
                        "contexto": contexto,
                        "opciones": _opciones_desde_lista(opciones),
                        "respuesta": resp,
                        "explicacion": it.get("explicacion", it.get("x", "")),
                        "fuente": "contenido/banco-original/banco.json",
                    })
    return items


def cargar_lotes(carpeta):
    """contenido/lotes/*.json (borradores de Freebuff): listas de items e/o/k/x."""
    items = []
    for ruta in sorted(glob.glob(os.path.join(carpeta, "*.json"))):
        with open(ruta, encoding="utf-8") as f:
            datos = json.load(f)
        lista = datos if isinstance(datos, list) else datos.get("preguntas", [])
        for it in lista:
            items.append({
                "id": it.get("id", ""),
                "examen": it.get("examen", "Saber 11"),
                "area": it.get("area", it.get("a", "")),
                "nivel": it.get("nivel", it.get("d", "")),
                "competencia": it.get("competencia", it.get("c", "")),
                "enunciado": it.get("enunciado", it.get("e", "")),
                "contexto": it.get("contexto", ""),
                "opciones": _opciones_desde_lista(it.get("opciones", it.get("o", []))),
                "respuesta": (it.get("respuesta") or it.get("k") or "").strip().upper(),
                "explicacion": it.get("explicacion", it.get("x", "")),
                "fuente": os.path.relpath(ruta, RAIZ),
            })
    return items


def cargar_dataset_externo(ruta):
    """Dataset grande externo (lista de items o dict examen -> lista de items)."""
    with open(ruta, encoding="utf-8") as f:
        datos = json.load(f)
    if isinstance(datos, dict) and all(isinstance(v, list) for v in datos.values()):
        pares = [(examen, lista) for examen, lista in datos.items()]
    elif isinstance(datos, list):
        pares = [("", datos)]
    else:
        raise SystemExit(f"No entiendo la estructura de {ruta}: ni lista ni dict de listas.")
    items = []
    for examen, lista in pares:
        for it in lista or []:
            items.append({
                "id": str(it.get("id", "")),
                "examen": it.get("examen", examen),
                "area": it.get("area", it.get("a", "")),
                "nivel": it.get("nivel", it.get("d", "")),
                "competencia": it.get("competencia", it.get("c", "")),
                "enunciado": it.get("enunciado", it.get("e", it.get("p", ""))),
                "contexto": it.get("contexto", it.get("ctx", "")),
                "opciones": _opciones_desde_lista(it.get("opciones", it.get("o", []))),
                "respuesta": (it.get("respuesta") or it.get("k") or "").strip().upper(),
                "explicacion": it.get("explicacion", it.get("x", "")),
                "fuente": os.path.relpath(ruta, RAIZ),
            })
    return items


# --------------------------------------------------------------------------
# Validacion
# --------------------------------------------------------------------------

def validar(items):
    """Limpia el texto, valida estructura y marca banderas.

    Devuelve (items, resumen, repetidas_entre_fuentes). Las banderas de
    duplicado cuentan repeticiones DENTRO de la misma fuente; la repeticion
    entre fuentes se reporta aparte como dato informativo.
    """
    vistos_id = Counter()
    vistos_enun = Counter()
    for it in items:
        it["enunciado"] = limpiar(it["enunciado"])
        it["contexto"] = limpiar(it["contexto"])
        it["explicacion"] = limpiar(it["explicacion"])
        for op in it["opciones"]:
            op["id"] = limpiar(op["id"]).upper()
            op["texto"] = limpiar(op["texto"])
            op["why"] = limpiar(op["why"])
        enun_total = f"{it['contexto']}\n{it['enunciado']}".strip()
        flags = []
        letras = [op["id"] for op in it["opciones"]]
        if it["respuesta"] not in LETRAS:
            flags.append("FLAG_NO_KEY")
        if len(it["opciones"]) != 4 or letras != list(LETRAS):
            flags.append("FLAG_MISSING_OPTION")
        if len(enun_total) < 15:
            flags.append("FLAG_SHORT_TEXT")
        it["flags"] = flags
        if it["id"]:
            vistos_id[(it["fuente"], it["id"])] += 1
        if it["enunciado"]:
            vistos_enun[(it["fuente"], it["examen"], it["enunciado"])] += 1
    # banderas de duplicados DENTRO de la misma fuente (segunda pasada)
    for it in items:
        if it["id"] and vistos_id[(it["fuente"], it["id"])] > 1:
            it["flags"].append("FLAG_DUP_ID")
        if it["enunciado"] and vistos_enun[(it["fuente"], it["examen"], it["enunciado"])] > 1:
            it["flags"].append("FLAG_DUP_ENUNCIADO")
    resumen = Counter(f for it in items for f in it["flags"])
    # repetidas entre fuentes (informativo, NO es bandera): grupos con el mismo
    # (examen, enunciado) que aparecen en mas de una fuente
    fuentes_por_grupo = {}
    for it in items:
        if it["enunciado"]:
            g = (it["examen"], it["enunciado"])
            fuentes_por_grupo.setdefault(g, set()).add(it["fuente"])
    repetidas_entre_fuentes = sum(1 for fs in fuentes_por_grupo.values() if len(fs) > 1)
    return items, resumen, repetidas_entre_fuentes


def escribir_salidas(items, resumen, repetidas_entre_fuentes):
    por_fuente = Counter(it["fuente"] for it in items)
    por_examen = Counter(it["examen"] or "(sin examen)" for it in items)
    with open(RUTA_SALIDA, "w", encoding="utf-8") as f:
        json.dump({
            "generado": date.today().isoformat(),
            "script": "python/validar_estructura.py",
            "nota": "Banco unificado y normalizado para auditoria cualitativa (Freebuff) e integracion. Las banderas estan en el campo flags de cada pregunta.",
            "totales": {
                "preguntas": len(items),
                "por_fuente": dict(sorted(por_fuente.items())),
                "por_examen": dict(sorted(por_examen.items())),
                "por_bandera": dict(sorted(resumen.items())),
                "sin_bandera": sum(1 for it in items if not it["flags"]),
                "repetidas_entre_fuentes": repetidas_entre_fuentes,
            },
            "preguntas": items,
        }, f, ensure_ascii=False, indent=1)
        f.write("\n")

    lineas = [
        "INFORME DE LIMPIEZA Y VALIDACION DEL BANCO (preliminar)",
        f"Fecha: {date.today().isoformat()}",
        f"Preguntas procesadas: {len(items)}",
        "",
        "Por fuente:",
    ]
    for fuente, n in sorted(por_fuente.items()):
        lineas.append(f"  {n:5d}  {fuente}")
    lineas.append("")
    lineas.append("Por examen:")
    for examen, n in sorted(por_examen.items()):
        lineas.append(f"  {n:5d}  {examen}")
    lineas.append("")
    lineas.append("Banderas de error sintactico/estructural:")
    for bandera in sorted(resumen):
        lineas.append(f"  {resumen[bandera]:5d}  {bandera}")
    lineas.append(f"  {sum(1 for it in items if not it['flags']):5d}  (sin bandera)")
    lineas.append("")
    lineas.append(f"Preguntas repetidas entre fuentes (informativo, no es error): {repetidas_entre_fuentes}")
    lineas.append("  (el banco del juego consolida las demas fuentes; las banderas de duplicado")
    lineas.append("   solo cuentan repeticiones DENTRO de la misma fuente)")
    lineas.append("")
    lineas.append("Ejemplos por bandera (hasta 5):")
    for bandera in sorted(resumen):
        lineas.append(f"- {bandera}:")
        n = 0
        for it in items:
            if bandera in it["flags"] and n < 5:
                extracto = (it["enunciado"] or "(sin enunciado)")[:90]
                lineas.append(f"    [{it['id'] or '(sin id)'}] {extracto}")
                n += 1
    with open(RUTA_INFORME, "w", encoding="utf-8") as f:
        f.write("\n".join(lineas) + "\n")
    return RUTA_SALIDA, RUTA_INFORME


def main(argv=None):
    ap = argparse.ArgumentParser(description="Limpieza y validacion estructural del banco.")
    ap.add_argument("--entrada", help="dataset grande externo (lista o dict examen->lista); si se omite, usa los bancos del repo")
    args = ap.parse_args(argv)

    if args.entrada:
        items = cargar_dataset_externo(args.entrada)
    else:
        items = []
        items += cargar_base_de_datos(os.path.join(RAIZ, "base-de-datos", "banco-preguntas.json"))
        items += cargar_banco_juego(os.path.join(RAIZ, "public", "juego", "banco-rs68.js"))
        items += cargar_banco_original(os.path.join(RAIZ, "contenido", "banco-original", "banco.json"))
        items += cargar_lotes(os.path.join(RAIZ, "contenido", "lotes"))

    items, resumen, repetidas = validar(items)
    ruta_salida, ruta_informe = escribir_salidas(items, resumen, repetidas)
    print(f"Preguntas procesadas: {len(items)}")
    print("Banderas: " + (", ".join(f"{k}={v}" for k, v in sorted(resumen.items())) or "ninguna"))
    print(f"Salida: {os.path.relpath(ruta_salida, RAIZ)}")
    print(f"Informe: {os.path.relpath(ruta_informe, RAIZ)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
