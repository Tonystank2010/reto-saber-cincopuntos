# M12 — Encabezados de caché de `/juego/*`

Fecha: 12 de diciembre de 2026. Cambio: solo `vercel.json` (PR dedicado). No se tocó el panel de
Vercel ni se desplegó nada: el PR lo fusiona la dueña y Vercel aplica el cambio al desplegar.

## Antes y después

| Recurso | Antes (`vercel.json` en main) | Después (este PR) |
|---|---|---|
| `/juego/Reto-Saber.html` (y todo `/juego/*`) | `no-cache, no-store, must-revalidate` | `public, max-age=0, must-revalidate` |
| `/juego/banco-rs68.js` | `public, max-age=0, must-revalidate` (regla específica, ya correcta) | igual (sin cambio) |
| `/sw.js` | `no-cache, no-store, must-revalidate` | **sin cambio** (debe seguir sin caché) |

## Por qué mejora

- Con `no-cache, no-store` el navegador ni siquiera conserva una copia reutilizable: en cada
  visita descarga de nuevo el HTML y los bancos, unos **600 KB comprimidos** según la medición
  del plan del 12-dic.
- Con `public, max-age=0, must-revalidate` el navegador guarda la copia y en cada visita la
  **revalida con el ETag**: si no cambió, Vercel responde **304 Not Modified** sin cuerpo, así
  que solo viajan los encabezados. Si cambió (nueva versión desplegada), responde 200 con el
  archivo completo. El usuario nunca queda con una versión vieja: la revalidación es obligatoria
  antes de usar la copia.
- `sw.js` se mantiene sin caché a propósito: el service worker debe revalidarse siempre para que
  el `const V` nuevo (y su cache) llegue sin retraso.

## Medición

Tamaños reales de los archivos en `main` (medidos localmente sobre el repositorio, 12-dic):

| Archivo | Tamaño sin comprimir |
|---|---|
| `public/juego/Reto-Saber.html` | 724.238 bytes (~724 KB) |
| `public/juego/banco-rs68.js` | 1.850.550 bytes (~1,85 MB) |
| `public/juego/banco-original.js` | 570.882 bytes (~571 KB) |

**Limitación anotada:** este entorno de trabajo bloquea las peticiones de red salientes
(`curl`/`wget` denegados), así que no se pudo medir la cabecera `Cache-Control` real de
producción ni capturar el 304 antes y después. La medición en vivo queda así (ejecutarla desde
una terminal normal, antes y después de fusionar y desplegar):

```bash
# Antes (hoy) y después de fusionar: comparar la cabecera y el código de respuesta
curl -sI https://reto-5aber.vercel.app/juego/Reto-Saber.html | grep -iE 'HTTP/|cache-control|etag'
curl -sI https://reto-5aber.vercel.app/juego/banco-rs68.js   | grep -iE 'HTTP/|cache-control|etag'
curl -sI https://reto-5aber.vercel.app/sw.js                 | grep -iE 'HTTP/|cache-control'

# Segunda visita simulada (con la copia guardada): debe responder 304 sin cuerpo
ETAG=$(curl -sI https://reto-5aber.vercel.app/juego/Reto-Saber.html | grep -i etag | tr -d '\r' | cut -d' ' -f2-)
curl -s -o /dev/null -w '%{http_code} %{size_download} bytes\n' \
     -H "If-None-Match: $ETAG" https://reto-5aber.vercel.app/juego/Reto-Saber.html

# Peso transferido de una visita completa (antes de fusionar)
curl -s -o /dev/null -w '%{size_download} bytes\n' --compressed https://reto-5aber.vercel.app/juego/Reto-Saber.html
curl -s -o /dev/null -w '%{size_download} bytes\n' --compressed https://reto-5aber.vercel.app/juego/banco-rs68.js
```

Resultado esperado después del cambio: la primera visita descarga igual (200), pero cualquier
visita posterior a una versión sin cambios responde `304` y transfiere solo encabezados, en vez
de volver a bajar los ~600 KB comprimidos del HTML y los bancos.

## Verificación

- `python3 -c "import json; json.load(open('vercel.json'))"` — JSON válido.
- `node tests/v63-bloques.cjs` y `npm test` en verde (ver PR).
- `/sw.js` conserva su cabecera sin caché; ninguna otra regla fue modificada.
