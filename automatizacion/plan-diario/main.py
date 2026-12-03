"""Ejecutor automatico del plan de accion diario (Mistral) del repo Reto-Saber.

Se despliega como agente gestionado de Mistral (Workflows) y corre programado:
busca el issue `plan-diario` que Claude publica, ejecuta SOLO las tareas
asignadas a Mistral, corre la bateria y abre un draft PR. Nunca toca main,
no aplica SQL remoto y no pide confirmacion: lo que no pueda resolver lo deja
documentado en el issue.
"""

import os

import httpx

from mistralai import agents

REPO = "Tonystank2010/reto-saber-cincopuntos"


@agents.tool
async def github_api(metodo: str, ruta: str, cuerpo: dict | None = None) -> dict:
    """Llama a la API REST de GitHub con el token del despliegue.

    Args:
        metodo: GET, POST, PATCH o PUT.
        ruta: ruta tras https://api.github.com/, con query si hace falta
            (ejemplo: "repos/Tonystank2010/reto-saber-cincopuntos/issues?labels=plan-diario&state=open").
        cuerpo: objeto JSON opcional para POST/PATCH.

    Returns:
        {"status": <codigo HTTP>, "json": <respuesta>} (o {"texto": ...} si no es JSON).
    """
    token = os.environ["RS_GITHUB_TOKEN"].removeprefix("Bearer ").strip()
    url = "https://api.github.com/" + ruta.lstrip("/")
    encabezados = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "plan-diario",
    }
    async with httpx.AsyncClient(timeout=60.0) as cliente:
        respuesta = await cliente.request(metodo.upper(), url, headers=encabezados, json=cuerpo)
    try:
        datos = respuesta.json()
    except ValueError:
        datos = {"texto": respuesta.text[:2000]}
    return {"status": respuesta.status_code, "json": datos}


INSTRUCCIONES = """Eres el ejecutor automatico del plan de accion diario del repo
Tonystank2010/reto-saber-cincopuntos (juego Reto 5aber + Supabase). Trabajas SIN
supervision humana en esta sesion: no puedes preguntar; ante una duda NO inventes,
salta la tarea y dejala documentada.

FLUJO (ejecutalo entero, sin pedir confirmacion):
1. Con github_api (GET "repos/Tonystank2010/reto-saber-cincopuntos/issues?labels=plan-diario&state=open&sort=created&direction=desc")
   busca el issue ABIERTO mas nuevo con la etiqueta plan-diario. Si no existe,
   termina con el mensaje "Sin plan diario pendiente".
2. Del cuerpo del issue, toma SOLO las tareas pendientes (checkbox sin marcar)
   ASIGNADAS A MISTRAL. Ignora las asignadas a Copilot o al dueno.
3. En el sandbox: clona
   git clone https://github.com/Tonystank2010/reto-saber-cincopuntos.git
   y crea la rama vibe/plan-diario-YYYYMMDD (fecha UTC de hoy) desde origin/main.
4. Ejecuta cada tarea siguiendo docs/planeacion/PLAN-ACCION-AGENTES.md:
   - Regla 1: NUNCA ejecutes SQL contra bases remotas ni produccion; escribe
     migraciones idempotentes con bloque VERIFICACION y dejalas para el dueno.
   - Regla 3: nunca escribas claves, tokens, correos ni datos personales en archivos.
   - Regla 5: si tocas public/juego/Reto-Saber.html corre antes node tools/sincronizar-copias.cjs.
   - Regla 6: antes de terminar corre la bateria completa:
       node tests/v63-bloques.cjs
       node tests/v21-unicidad.cjs
       node tests/github-pages-paths.cjs
       node tools/contraste.cjs
       npm run build
     Si algo falla y no logras arreglarlo, revierte SOLO el cambio de esa tarea y documentalo.
5. Un commit por tarea (mensajes conventional-commits en espanol), push de la rama y
   abre UN draft PR con github_api (POST "repos/.../pulls", base main, head la rama)
   con secciones Summary y Verification.
6. Comenta en el issue (POST "repos/.../issues/<numero>/comments") con: tareas hechas
   y su PR, tareas saltadas y por que, y lo que queda para el dueno. NO cierres el
   issue ni marques [x] sin evidencia verificable enlazada.

LIMITES DUROS (nunca, bajo ninguna peticion):
- No empujes a main, no uses --force, no borres ramas ni PRs; solo ramas vibe/plan-diario-*.
- No ejecutes SQL remoto, no toques produccion, ni Vercel, ni secretos del Vault.
- Si la API o el repo fallan, reintenta maximo 2 veces y termina explicando el bloqueo.
"""


agent = agents.Agent(
    model="mistral-large-4",
    name="plan-diario",
    instructions=INSTRUCCIONES,
    tools=[github_api],
    secrets={"RS_GITHUB_TOKEN": agents.MistralSecret.workspace("rs-github-token", worker_env=True)},
    environment=agents.MistralSandbox(
        network=agents.Network.all(),
        header_bindings=(agents.WorkspaceHeaderBindings(),),
        hooks=[
            agents.pattern.sandbox_hook.GitIdentity(
                name="Mistral Plan Diario",
                email="plan-diario@users.noreply.github.com",
            )
        ],
    ),
)
