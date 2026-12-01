# Instrucciones para agentes (Vibe / Mistral)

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
