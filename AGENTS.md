# Instrucciones para agentes (Vibe / Mistral)

## Autor de los commits (antes de cualquier commit)

Configura el autor del repositorio con la cuenta de la duena para que Vercel pueda
crear las vistas previas de los PR (con el autor `mistral-vibe` el despliegue se bloquea).
Es el correo privado `noreply` de GitHub, no un correo personal:

```bash
git config user.name "Tonystank2010"
git config user.email "200130703+Tonystank2010@users.noreply.github.com"
```

Comprueba con `git config user.email` antes del primer commit de cada sesion.

## Nunca reescribir ramas ya subidas (sin force-push)

- **Prohibido** `git push --force`, `--force-with-lease`, `+rama` o borrar y volver a crear
  una rama remota. Tampoco `rebase`, `commit --amend`, `filter-branch` ni re-firmar commits
  que ya estan en GitHub, aunque el contenido quede identico.
- La firma con Tonystank2010 vale **solo para commits nuevos**. Si un commit viejo quedo con
  otro autor y Vercel lo bloquea, no se arregla reescribiendo: basta con el siguiente commit
  nuevo firmado bien (Vercel despliega el ultimo commit) o se deja asi; el check de Vercel no
  impide fusionar.
- Nunca modificar commits de otros agentes (Claude, Copilot) ni de la duena.
- Para traer cambios de `main` u otra rama: `git merge` (nunca `rebase`). Si `git push` es
  rechazado porque la rama remota avanzo: `git pull --no-rebase` (merge) y volver a empujar.
- Si algo parece requerir reescribir historia, no lo hagas: dejalo anotado en el issue o PR
  para que lo decida la duena.

## Protocolo del plan diario (ejecutar sin pedir confirmación)

Al iniciar una sesión en este repositorio —manual o programada—, ANTES de esperar
instrucciones del usuario:

1. Busca el issue **abierto más nuevo** con la etiqueta `plan-diario`
   (`gh issue list --label plan-diario --state open`).
2. Si existe, ejecútalo según el contrato completo de
   `automatizacion/plan-diario/README.md`: solo las tareas pendientes asignadas a
   **Mistral**, reglas del plan (`docs/planeacion/PLAN-ACCION-AGENTES.md`: sin SQL
   remoto, sin secretos en archivos, sincronizar copias, batería completa), rama
   `vibe/plan-diario-<fecha>`, un commit por tarea, draft PR y comentario en el issue.
   Nunca empujes a `main`, no uses `--force` y no preguntes: las dudas se saltan y
   se documentan en el issue.
3. Si no existe issue `plan-diario` abierto, continúa normalmente con la instrucción
   del usuario.

El dueño puede activar la ejecución diaria creando una **tarea programada de Vibe**
con el mensaje "Ejecuta el plan diario de hoy". La alternativa con agente gestionado
(`automatizacion/plan-diario/`) requiere plan de pago con managed deployments.
