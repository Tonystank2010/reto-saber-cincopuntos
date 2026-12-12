# Plan de los próximos días (13 al 20 de diciembre de 2026)

Modo de trabajo: **Freebuff produce, Claude revisa y fusiona** (ver `FLUJO-REVISION-PR.md`). Si a Claude se le acaban los créditos, Freebuff sigue y espera: los PRs quedan en borrador hasta que Claude los revise.

## Freebuff, cada día (ritmo acelerado, ajustado el 12 de diciembre)

**Meta:** que cada uno de los 85 temas de Saber 11 llegue a **15 preguntas (3 lotes)**. Hoy cada tema tiene un lote de 5, así que faltan unos **217 lotes**. Ritmo: **30 lotes por día**, del 13 al 20 de diciembre.

| Día | Lotes | Área | Cómo |
|---|---|---|---|
| Domingo 13 | 30 | Matemáticas (24 temas × 1 lote nuevo, más 6 repetidos de los temas con más peso) | un PR por área y por día, hasta 10 lotes por PR |
| Lunes 14 | 30 | Lectura Crítica | ídem |
| Martes 15 | 30 | Ciencias Naturales | ídem |
| Miércoles 16 | 30 | Sociales y Ciudadanas | ídem |
| Jueves 17 | 30 | Inglés | ídem |
| Viernes 18 | 30 | Segunda vuelta de Matemáticas | cada tema llega a 3 lotes |
| Sábado 19 | 30 | Segunda vuelta de Lectura Crítica y Ciencias Naturales | ídem |
| Domingo 20 | 30 | Segunda vuelta de Sociales e Inglés, y correcciones que Claude devuelva | ídem |

Reglas de cada lote (no se aflojan por ir rápido): 5 preguntas, claves repartidas entre A y D (no siempre la misma letra), la correcta no siempre la más larga, sin nombres de personas reales ni material del Icfes, datos exactos, explicación propia y `node tools/validar-lote.cjs` en verde. Cada lote nuevo trata **otro subtema** distinto de los lotes ya hechos del mismo tema; no repetir enunciados. PR en borrador, sin tocar otros archivos.

Si un día no alcanza para 30, mejor entregar 20 bien hechos que 30 con errores: cada pregunta mal hecha llega a los estudiantes.

## Claude, cada día

- Revisar y fusionar los PRs de contenido que cumplan los criterios (la supervisión de cada hora corre `tools/revisar-pr.cjs`).
- Regenerar el banco después de cada tanda y subir la caché del service worker.
- Corregir en un PR propio lo que falle (claves, datos, conflictos).

## Dueña

- Completar los campos del documento `docs/legal/DOSSIER-REGISTRO-PROYECTO.md` (el nombre ya está decidido: Reto 5aber; falta la búsqueda de antecedentes en la SIC).
- Decidir si el banco completo se protege desde el servidor.
- Docentes que revisen una muestra de los lotes de Freebuff (P09 y P12).

## Mistral

- M12 (caché de `/juego/*`), M13 (revisar `push_cinco_avisos`) y M14 (`supabase/README.md`), según el issue del plan diario.

## Aviso

Cada lote nuevo entra al banco del juego, así que una pregunta mal hecha llega a los estudiantes. Por eso Claude lee todas las respuestas antes de fusionar y la revisión docente sigue pendiente.
