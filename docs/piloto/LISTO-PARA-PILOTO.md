# ¿Listo para el piloto? (pasada final de calidad, T9 — 4 de diciembre de 2026)

Pasada hecha por Claude sobre `main` en ac6cefe (después de fusionar los PR 173 a 176).
GitHub Actions no corre por facturación hasta el 1 de enero, así que todo se probó en local.

## Resumen

| Área | Estado | Detalle |
|---|---|---|
| Batería de pruebas (`npm test` + `npm run build`) | ✅ Listo | Todo en verde: unicidad, claves del banco (correcta más larga en 30,1 %), bloques, push, rutas, contraste, unitarias, 40 chequeos de seguridad, demo y hojas de docentes al día. |
| E2E con Playwright | ✅ Listo | 40 de 40 pruebas en verde, incluida la nueva de frecuencia de avisos (T7). |
| Lighthouse móvil, portada (`/index.html`) | ✅ Listo | Rendimiento 100 · Accesibilidad 100 · Buenas prácticas 100. |
| Lighthouse móvil, juego (`/juego/Reto-Saber.html`) | ⚠️ En el borde | Rendimiento 86–91 según la corrida (meta 90; antes 84–86) · Accesibilidad 100 · Buenas prácticas 100. Ver abajo. |
| Banco de preguntas | ✅ Listo para revisión docente | Claves balanceadas, pista de longitud corregida (T3), catálogo coherente (T5), hojas por examen sin clave (T8). |
| CI en GitHub | ⛔ Bloqueado | Facturación de GitHub Actions (D11). La batería local es la prueba. |
| Supabase: función de uso diario (T6) | ✅ Listo | Aplicada por la dueña el 4-dic. Verificado por Claude: las dos funciones existen, `rs_uso_diario` no es SECURITY DEFINER, devuelve solo `dia`, `personas_activas` y `respuestas`, anon no puede ejecutarla y una sesión sin plan desarrollador recibe «El uso agregado solo puede consultarlo el rol desarrollador». El asesor de seguridad no la marca. |
| Supabase: *Leaked password protection* | ✅ Aceptado | Solo existe en el plan Pro y el proyecto está en el gratuito. El aviso del asesor queda aceptado; en su lugar se endurecen las reglas de contraseña (ver punto 2). |
| Supabase: otros avisos del asesor | ✅ Aceptados | `rs_mi_plan` y `rs_registrar_puntos` son SECURITY DEFINER ejecutables por usuarios con sesión: es intencional, el juego las llama (puntos en servidor, M6) y anon no puede. |
| Revisión docente del banco (P09) | ⛔ Pendiente de la dueña | Hojas listas en `docs/piloto/revision/`. Enviar solo `HOJA-SABER-11.md`, `HOJA-SABER-PRO.md` y `HOJA-SABER-TYT.md`; **no** enviar `ANEXO-CLAVES.md`. |

## Cómo se midió Lighthouse

- Lighthouse 12.6.0, perfil móvil, Chromium sin cabeza.
- Servidor local de `public/` con compresión brotli, para parecerse a Vercel. Sin compresión los
  números salen artificialmente bajos (53–55 en el juego) y no sirven.
- En móvil la portada `/` redirige al juego a propósito; la portada se midió en `/index.html`.

## Por qué el juego no llega a 90 y qué haría falta

Métricas del juego: FCP 2,8 s · LCP 3,4 s · TBT 30 ms · CLS ≈ 0,05. El tiempo de bloqueo es
bajo; lo que pesa es la **primera pintura**:

1. `Reto-Saber.html` pesa unos 535 KB y trae todo el código y estilos en línea.
2. El banco `banco-rs68.js` (1,7 MB, unos 269 KB con brotli) se carga con un `<script>` síncrono
   antes de pintar, así que la pantalla espera a que llegue y se ejecute.

Un `preload` del banco se probó y no mejoró la nota (se revirtió).

**Hecho (pantalla inicial):** el HTML ya trae dentro de `#app` una pantalla mínima («Reto 5aber ·
Preparando tus preguntas…») que el navegador pinta mientras baja el banco. La primera pintura
bajó de 2,8 s a 1,4 s y la nota quedó entre 86 y 91 (FCP 1,4 s · LCP 3,4–3,6 s). El juego la
reemplaza al dibujar la primera pantalla; la E2E completa sigue en verde.

**Lo que faltaría para pasar de 90 con holgura:** el LCP depende de que el banco termine de
bajar, porque toda la app (incluida la pantalla de entrada) se dibuja con JavaScript que usa el
banco. Habría que cargar el banco de forma asíncrona y arrancar el juego cuando llegue, lo que
toca unos 40 bloques `<script>` que hoy suponen que `BANK` ya existe. No se hizo para no
arriesgar el piloto.

Para el piloto no es un bloqueo: la accesibilidad y las buenas prácticas están en 100, el
usuario ve la marca en 1,4 s y, después de la primera visita, el service worker sirve el juego
sin esperar la red.

## Lo que falta y quién lo hace

| # | Qué | Quién |
|---|---|---|
| 1 | ~~Aplicar `20261204120000_uso_diario.sql`~~ Hecho y verificado el 4-dic | Dueña |
| 2 | En Authentication → Sign In / Providers → Email: longitud mínima de contraseña 8 o más y exigir letras y números (la protección contra contraseñas filtradas solo está en el plan Pro; activarla si algún día se sube de plan) | Dueña |
| 3 | Enviar las tres hojas por examen a los docentes (P09) | Dueña |
| 4 | Borrar la rama remota sobrante `claude/t5-d1-t7` (GitHub → Branches) | Dueña |
| 5 | Comprobar en producción que `/juego/banco-rs68.js` responde con `Cache-Control: public, max-age=0, must-revalidate` (C5) después del despliegue | Dueña o Claude |
| 6 | Carga asíncrona del banco (refactor grande) si se quiere rendimiento ≥ 90 estable | Claude, después del piloto |
| 7 | Volver a tener GitHub Actions (medio de pago o esperar al 1 de enero) | Dueña |

## Veredicto

**Listo para un piloto pequeño** una vez hechos los puntos 1 a 3 (el 2 son dos minutos en el panel). El rendimiento del juego queda
en el borde de la meta y la mejora grande se deja para después del piloto.
