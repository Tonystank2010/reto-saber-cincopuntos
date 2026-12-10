# Senales medibles del piloto (P03/P04)

> Borrador para la dueña, pedido el 10 de diciembre de 2026. Define, para cada una de las
> «tres señales» de `docs/planeacion/PROPUESTA-P03.md`, qué número exacto se mira, de dónde
> sale, el umbral sugerido y cómo consultarlo **sin nombres, correos ni ids** de los
> participantes. Las consultas solo se hacen en producción después de que la dueña aplique
> y verifique la migración `20261210130000_senales_piloto.sql` (hoy está **pendiente de
> aplicar**, ver `supabase/README.md`).

Fuente común de datos: `public.rs_ops_puntos` (hotfix del 30 de noviembre). Cada fila es una
respuesta puntuable confirmada por el servidor **con sesión iniciada**. Límite conocido: los
participantes sin sesión no generan filas, así que las señales miden el uso autenticado.

Las dos señales automáticas salen de la función `public.rs_senales(dias)`, que devuelve
**solo agregados por día** — `(dia, personas_activas, respuestas, regresos, personas_ayer)` —
y solo la puede consultar el rol desarrollador. Nunca devuelve ids, correos ni nombres.

---

## Señal 1 · Regreso al día siguiente

| | |
|---|---|
| **Número exacto** | Porcentaje de regreso del día `d`: `regresos ÷ personas_ayer × 100`, donde `regresos` = personas activas el día `d` que también lo estuvieron el día `d − 1`, y `personas_ayer` = personas activas el día `d − 1`. Para la semana del piloto: `suma(regresos) ÷ suma(personas_ayer) × 100` de los días completos. |
| **De dónde sale** | `public.rs_senales()` (columnas `regresos` y `personas_ayer`), migración `20261210130000_senales_piloto.sql` — **pendiente de aplicar**. Mientras no se aplique, esta señal **no se puede calcular**: `rs_uso_diario()` solo da personas y respuestas por día, sin cruzar días. |
| **Umbral sugerido** | Al menos **40 %** de los participantes vuelve al día siguiente alguna vez durante el piloto (P03). |
| **Consulta sin datos personales** | `select dia, regresos, personas_ayer, round(100.0 * regresos / nullif(personas_ayer, 0), 1) as regreso_pct from public.rs_senales(30) order by dia;` |

## Señal 2 · Preguntas por sesión

| | |
|---|---|
| **Número exacto** | Promedio de preguntas respondidas por persona activa en el día: `respuestas ÷ personas_activas` (por día y promedio de la semana del piloto). |
| **De dónde sale** | `public.rs_senales()` (columnas `respuestas` y `personas_activas`). |
| **Umbral sugerido** | La propuesta pide **al menos 15 preguntas por sesión**. **Límite del proxy (documentado):** el servidor no registra sesiones ni su duración, solo operaciones de puntos; por eso se mide por *persona activa al día* y no por sesión. Si una persona entra dos veces en un día, este número queda **por debajo** del «por sesión» real. Se interpreta así: si el promedio diario por persona pasa de 15, el «por sesión» también lo hace; si queda por debajo, revisar antes de concluir. No hace falta migración adicional: no hay dato de sesión que agregar sin tocar el juego (fuera de alcance este turno). |
| **Consulta sin datos personales** | `select dia, respuestas, personas_activas, round(respuestas::numeric / personas_activas, 1) as preguntas_por_persona from public.rs_senales(30) order by dia;` |

## Señal 3 · Preguntas que nadie entiende

| | |
|---|---|
| **Número exacto** | Lista de preguntas marcadas como confusas por docentes y participantes (cada persona o docente anota la pregunta o instrucción más confusa de la semana). |
| **De dónde sale** | **Manual, no sale de la base de datos:** el servidor guarda el avance agregado del juego (`progreso.datos`) y las operaciones de puntos, pero no un historial por pregunta de aciertos/errores identificables. Se lleva en la hoja de revisión del banco (tarea P09, `docs/planeacion/HOJA-REVISION-BANCO.md`) y con la señal cualitativa semanal de P03. |
| **Umbral sugerido** | Cero preguntas confusas sin gestionar al final de cada semana: toda pregunta anotada entra a la hoja de revisión y se corrige al día siguiente (regla de lotes del plan semanal). |
| **Cómo se registra sin datos personales** | La hoja usa los identificadores de pregunta del banco (p. ej. `S11LEC-B001`), nunca nombres de participantes. Quien la anota es el docente. |

---

## Qué le falta a esta medición (pendiente de la dueña)

1. Aplicar `20261210130000_senales_piloto.sql` con backup (hoy en archivo, **sin aplicar**).
   Antes, correr su prueba pgTAP en Supabase local: `supabase/tests/senales_piloto.sql`
   (17 casos, todos «ok»).
2. Verificar después de aplicar que `rs_senales` no aparece en los avisos del linter y que
   anon no puede ejecutarla (`has_function_privilege('anon', 'public.rs_senales(integer)', 'EXECUTE')` → `f`).
3. Durante el piloto: consultar las dos señales automáticas una vez al día (o al final de la
   semana) con las consultas de arriba y anotar los resultados junto con la lista manual de
   la señal 3.

**Privacidad:** ninguna consulta ni reporte del piloto incluye nombres, correos, ids ni
cualquier dato que identifique a un participante; solo conteos por día.
