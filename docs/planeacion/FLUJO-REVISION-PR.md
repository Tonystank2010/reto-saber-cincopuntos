# Flujo de revisión y fusión de PRs de contenido

Decidido por la dueña el 12 de diciembre de 2026: Freebuff produce el contenido; Claude solo revisa los PRs, corrige errores y los fusiona cuando cumplen los criterios. Mientras Claude no tenga créditos, Freebuff sigue produciendo en borrador y espera.

## Qué puede fusionar Claude sin preguntar

Solo PRs de **contenido**, con todos estos criterios:

1. Todos los archivos están en `contenido/lotes/*.json` (y, opcionalmente, `docs/planeacion/COBERTURA-TEMAS-SABER11.md`).
2. `node tools/revisar-pr.cjs <numero>` imprime **PASA** (formato, 4 opciones distintas, clave válida, explicación, sin correos ni claves, `validar-lote` en archivos nuevos, sin conflicto).
3. Claude **leyó cada pregunta nueva o cambiada** y la respuesta marcada es correcta, sin errores de datos (por ejemplo, votar no es obligatorio en Colombia).
4. Las claves de la tanda están repartidas entre A, B, C y D, y la correcta no es siempre la opción más larga.
5. Si el PR toca lotes ya importados al banco, Claude regenera `banco-original.js` (`node contenido/banco-original/construir.cjs --sin-pdf`), sincroniza copias, sube la versión `V` de `public/sw.js` y comprueba `npm test` y `npm run build`.

Los PRs de contenido con conflicto no se arreglan empujando a la rama de Freebuff: Claude los rehace en un PR propio desde `main`, fusionando la rama de Freebuff, y lo fusiona con **merge commit** (no squash) para que el PR original quede marcado como fusionado.

## Qué NO fusiona Claude sin la dueña

- Cualquier PR que toque el juego (`public/`), `supabase/**`, `vercel.json`, `.github/`, pagos o datos de usuarios.
- Migraciones SQL (nunca se aplican sin la orden expresa de la dueña).
- Cualquier cosa que falle `revisar-pr.cjs`, o que Claude no haya podido leer entero.

## Qué hace Freebuff

- Lotes de 5 preguntas de Saber 11 en `contenido/lotes/`, siguiendo `INSTRUCCIONES-FREEBUFF.md`, empezando por los temas con menos cobertura (`COBERTURA-TEMAS-SABER11.md`).
- Valida cada lote con `node tools/validar-lote.cjs` antes del PR.
- Abre PRs en **borrador**, un tema por PR, o varios lotes del mismo tema.
- No fusiona, no toca otros archivos, no recibe claves ni datos de estudiantes.

## Qué hace Claude

- Corre `node tools/revisar-pr.cjs` en cada PR abierto de contenido (la supervisión de cada hora lo hace sola y avisa).
- Lee las preguntas, corrige errores en un PR propio, regenera el banco y fusiona.
- Marca el PR como listo con `/ccr/ready_for_review` si está en borrador, solo para fusionar.

## Límite de la automatización

`revisar-pr.cjs` no sabe si una respuesta es correcta: eso lo decide la lectura de Claude y, después, la revisión docente. Los lotes de Freebuff siguen pendientes de revisión docente.
