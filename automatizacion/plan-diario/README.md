# plan-diario — ejecutor automático del plan de acción

Agente gestionado de Mistral (Agents SDK / Workflows) que ejecuta el plan de acción
diario **sin que el dueño tenga que pedirlo**: cada mañana busca el issue que Claude
publica con la etiqueta `plan-diario`, ejecuta solo las tareas asignadas a Mistral
y abre un draft PR con la evidencia.

## Contrato con Claude (quién asigna el plan)

Claude publica el plan del día como **un issue** en `Tonystank2010/reto-saber-cincopuntos`:

- Título: `Plan de acción — <fecha>`
- Etiqueta: `plan-diario` (el agente solo lee issues con esta etiqueta)
- Cuerpo: lista de tareas con checkbox y asignación explícita, por ejemplo:
  - `- [ ] **(Mistral)** Corregir X en ...`
  - `- [ ] **(Copilot)** Ajustar Y en ...`
  - `- [ ] **(Dueño)** Revisar Z ...`

El agente toma el issue **abierto más nuevo** con esa etiqueta y solo las tareas
pendientes marcadas `(Mistral)`.

## Qué hace cada ejecución (programada)

1. Busca el issue `plan-diario` abierto más nuevo. Si no hay, termina sin hacer nada.
2. Clona el repo y crea la rama `vibe/plan-diario-<fecha UTC>`.
3. Ejecuta las tareas asignadas a Mistral respetando las reglas del
   `docs/planeacion/PLAN-ACCION-AGENTES.md`: sin SQL remoto, sin secretos en archivos,
   sincroniza copias si toca el juego y corre la batería completa
   (`v63-bloques`, `v21-unicidad`, `github-pages-paths`, `contraste`, `build`).
4. Un commit por tarea, push de la rama y **un draft PR** con Summary/Verification.
5. Comenta el issue con lo hecho, lo saltado (y por qué) y lo que queda para el dueño.

## Límites duros

- Nunca empuja a `main`, no usa `--force`, no borra ramas ni PRs.
- Nunca ejecuta SQL remoto ni toca producción, Vercel ni secretos.
- No pregunta (no hay humano en la sesión): las dudas se saltan y se documentan.
- Máximo 2 reintentos ante fallos de API; luego termina explicando el bloqueo.

## Puesta en marcha (una sola vez, dueño)

1. **Token de GitHub** (fine-grained PAT, solo `Tonystank2010/reto-saber-cincopuntos`,
   permisos: Contents RW, Pull requests RW, Issues RW, Workflows RW si se pide).
   Guárdalo como **workspace secret** en Mistral Studio con el nombre `rs-github-token`.
2. **Sandbox Proxy** (Secrets Manager → Sandbox Proxy): crea la regla
   `Authorization: Bearer <rs-github-token>` para los hosts `github.com` y
   `api.github.com` (path `/`). Así el sandbox clona y empuja sin ver el token.
3. **Despliegue**: desde la rama con este proyecto,
   `uv run --env-file .env agents deploy` (o despliegue gestionado desde este
   directorio en Studio). El agente queda registrado como workflow `plan-diario`.
4. **Horario**: programa diaria (p. ej. 07:00 `America/Bogota`) la ejecución del
   workflow `plan-diario` con input `{"tarea": "ejecutar el plan diario"}`.
5. Prueba: publica un issue de prueba con la etiqueta y usa "Trigger now" del
   schedule, o `mistral agents chat plan-diario -m "ejecuta el plan diario"`.

## Estructura

- `main.py` — el agente: instrucciones, guardas y la herramienta `github_api`
  (REST autenticado con el secret `rs-github-token`, sin exponer el valor al modelo).
- `pyproject.toml` / `uv.lock` — dependencias fijadas (SDK 1.1.3, extras
  `bashkit`, `koyeb`, `sessions-client`).
- `Dockerfile` — el que construye el despliegue gestionado (`agents run-worker`).
