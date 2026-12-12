# Plan de los próximos días (13 al 20 de diciembre de 2026)

Modo de trabajo: **Freebuff produce, Claude revisa y fusiona** (ver `FLUJO-REVISION-PR.md`). Si a Claude se le acaban los créditos, Freebuff sigue y espera: los PRs quedan en borrador hasta que Claude los revise.

## Freebuff, cada día

| Día | Lotes de Saber 11 | Dónde buscar los temas |
|---|---|---|
| Domingo 13 | 6 lotes de Matemáticas (temas sin cobertura) | `COBERTURA-TEMAS-SABER11.md` |
| Lunes 14 | 6 lotes de Lectura Crítica | ídem |
| Martes 15 | 6 lotes de Ciencias Naturales | ídem |
| Miércoles 16 | 6 lotes de Sociales y Ciudadanas | ídem |
| Jueves 17 | 6 lotes de Inglés | ídem |
| Viernes 18 | Repaso: corregir lo que Claude devuelva y cerrar huecos de cobertura | ídem |
| Sábado 19 y domingo 20 | Lotes de los temas que sigan con menos de 5 preguntas | ídem |

Reglas de cada lote: 5 preguntas, claves repartidas entre A y D, la correcta no siempre la más larga, sin nombres de personas reales ni material del Icfes, explicación propia, y `node tools/validar-lote.cjs` en verde. PR en borrador, sin tocar otros archivos.

## Claude, cada día

- Revisar y fusionar los PRs de contenido que cumplan los criterios (la supervisión de cada hora corre `tools/revisar-pr.cjs`).
- Regenerar el banco después de cada tanda y subir la caché del service worker.
- Corregir en un PR propio lo que falle (claves, datos, conflictos).

## Dueña

- Completar los campos del documento `docs/legal/DOSSIER-REGISTRO-PROYECTO.md` y elegir 3 nombres finalistas.
- Decidir si el banco completo se protege desde el servidor.
- Docentes que revisen una muestra de los lotes de Freebuff (P09 y P12).

## Mistral

- M12 (caché de `/juego/*`), M13 (revisar `push_cinco_avisos`) y M14 (`supabase/README.md`), según el issue del plan diario.

## Aviso

Cada lote nuevo entra al banco del juego, así que una pregunta mal hecha llega a los estudiantes. Por eso Claude lee todas las respuestas antes de fusionar y la revisión docente sigue pendiente.
