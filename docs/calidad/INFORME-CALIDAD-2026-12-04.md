# Informe de calidad y seguridad · 4 de diciembre de 2026

Hecho por Claude sobre `main` en c0b4281, con los arreglos de este mismo informe. Cubre:

1. Simulaciones de fallas en el juego.
2. Análisis de datos del banco y del uso.
3. Análisis de seguridad con el OWASP Top 10 (2021).
4. Pruebas unitarias, de vulnerabilidades y E2E.
5. Mejoras propuestas por área.

El flujo de tareas que sale de este informe está en `docs/planeacion/FLUJO-DE-TAREAS.md`.

## 1. Simulaciones de fallas

Se corrieron 23 escenarios con Playwright en un Chromium real, en un celular de 390 px salvo
que se diga otra cosa. Las fallas que dejaban el juego roto se corrigieron, y para cada una
quedó una prueba E2E en `tests/e2e/fallas.spec.js`.

| Área | Escenario | Resultado | Acción |
|---|---|---|---|
| Red | El banco de preguntas no carga (404 o red cortada en la primera visita) | ❌→✅ Antes se veía la pantalla de entrada, pero el juego quedaba roto (`CAT is not defined`) y no se podía jugar. | **Corregido:** aviso «No pudimos cargar las preguntas» con botón «Reintentar». |
| Red | Banco muy lento (6 s) | ✅ La pantalla inicial aparece a los 50 ms y el juego abre cuando llega el banco. | — |
| Red | Sin internet después de la primera visita | ✅ Recarga sin red, conserva la sesión y abre lecciones desde la caché. | — |
| Red | Primera visita sin internet | ⚠️ El navegador muestra su propia página de error. | Normal en una web. |
| Nube | Supabase sin respuesta al crear cuenta | ✅ La cuenta se crea en modo local. | — |
| Nube | Supabase responde con error 500 | ✅ El juego sigue usable en local. | Prueba E2E nueva. |
| Datos | Almacenamiento bloqueado (modo privado estricto) | ✅ La app abre aunque no pueda guardar. | Prueba E2E nueva. |
| Datos | Datos guardados que no son JSON | ✅ Los ignora y muestra la entrada. | Prueba E2E nueva. |
| Datos | Campos del usuario dañados (`done:null`, `xp:"abc"`, `v:null`) | ❌→✅ Antes `done:null` rompía el camino y las vidas se mostraban como «null». | **Corregido:** `normU` repara los campos contra los valores por defecto al cargar. |
| Datos | Almacenamiento lleno al guardar | ⚠️ La lección abre, pero el progreso no se guarda y el usuario no se entera. | Mejora propuesta: avisar. |
| Juego | Responder todo mal en 4 lecciones | ✅ Las vidas bajan de 5 a 0. | Ver nota sobre vidas. |
| Juego | Doble clic rápido en «Comprobar» | ✅ No se salta preguntas. | — |
| Juego | Recargar en mitad de una lección | ✅ Vuelve al camino. | Mejora propuesta: avisar que la lección se perdió. |
| Juego | Reloj del teléfono adelantado | ✅ Las vidas vuelven a las 24 h. | Las vidas dependen del reloj del teléfono: es manipulable, pero solo afecta al propio usuario. |
| Juego | Recorrer 6 pestañas, 4 subpestañas de perfil y los 3 exámenes | ✅ Sin errores de JavaScript. | — |
| Pantalla | Anchos de 320, 768 y 1366 px | ✅ Sin desborde horizontal en ninguna pestaña. | — |
| Accesibilidad | Letra al 200 % | ✅ Sin desborde. | — |
| Accesibilidad | Lección completa solo con teclado (1–4 y Enter) | ✅ | — |
| Accesibilidad | Modo oscuro y movimiento reducido | ✅ | — |
| Seguridad | Código HTML o JavaScript en nombre y correo | ✅ No se ejecuta. | — |
| Seguridad | Editar el XP desde la consola del navegador | ⚠️ El XP local se puede inflar. | La liga en la nube usa puntos registrados en el servidor (`rs_registrar_puntos`, tope de 500 por operación), así que el ranking real no cambia. |

**Nota sobre las vidas.** Con 0 vidas la lección igual abre, porque las vidas solo se aplican en
el «modo reto» (`u.reto`). Es una decisión de diseño. Conviene que la dueña confirme si el
contador de vidas debe verse fuera de ese modo, porque «0 vidas» jugando puede confundir.

## 2. Análisis de datos

### Banco de preguntas (`public/juego/banco-rs68.js`)

| Examen | Preguntas curadas | Básico / Intermedio / Avanzado | Áreas | Enunciado (mediana / p90 / máximo, caracteres) | Competencias distintas |
|---|---|---|---|---|---|
| Saber 11 | 585 | 195 / 195 / 195 | 5 × 117 | 77 / 159 / 254 | 54 |
| Saber Pro | 500 | 165 / 170 / 165 | 5 × 100 | 118 / 188 / 341 | 147 |
| Saber TyT | 505 | 165 / 176 / 164 | 5 × 100–104 | 115 / 201 / 332 | 76 |

- **Claves balanceadas:** ninguna letra pasa del 35 % en ningún examen.
- **Pista de longitud:** la respuesta correcta es la opción más larga en el 30,1 % de las
  preguntas (lo esperable por azar es 25 %).
- **Explicaciones:** cada distractor del banco curado tiene su propia explicación (T2) y no hay
  enunciados repetidos (T4).
- **Hallazgo — banco generado (`GENPRO`, 510 preguntas de Pro/TyT):**
  - El juego lo mezcla con el curado en Saber Pro y TyT.
  - Sus 1.530 distractores usan solo 126 explicaciones distintas. Por ejemplo, «Ese conector
    expresa otra relación entre las ideas» se repite 150 veces.
  - Es la misma deuda que tenía el banco curado antes de T2 y queda como tarea nueva.
- Ninguna pregunta usa imágenes ni gráficos: matemáticas y ciencias dependen solo del texto.

### Uso real (Supabase, consultas de solo lectura y solo conteos)

| Dato | Valor |
|---|---|
| Cuentas en la nube | 4, todas con correo confirmado (la primera es del 23-nov) |
| Activas en los últimos 7 días | 2 |
| Perfiles | 3 básicos y 1 desarrollador |
| Filas de progreso / duelos / suscripciones push | 4 / 9 / 3 |
| Operaciones de puntos en el servidor (`rs_ops_puntos`) | 0 |
| Registros de auditoría | 0 |

Lectura de estos números:
- Todavía no hay usuarios reales: son cuentas de prueba.
- `rs_ops_puntos` en 0 indica que nadie ha jugado con la versión que registra puntos en el
  servidor. Hay que revisarlo en el piloto.
- La tabla `auditoria` existe, pero nada escribe en ella (ver A09).

## 3. OWASP Top 10 (2021)

| # | Riesgo | Estado | Evidencia | Pendiente |
|---|---|---|---|---|
| A01 | Control de acceso roto | ✅ Bien | Las 8 tablas tienen RLS y sus políticas usan `(select auth.uid())`. `perfiles` tiene guardias contra autoascenso de rol o plan (`rs_guardia_perfiles`, `rs_tope_desarrollador`). anon no escribe (`tests/seguridad.cjs`). `rs_uso_diario` solo responde al rol desarrollador (verificado hoy). | — |
| A02 | Fallas criptográficas | ✅ Bien | HTTPS con HSTS de 1 año. Las claves locales usan PBKDF2 de 256 bits con sal, y las de la nube bcrypt (Supabase). No hay secretos en el cliente (10 comprobaciones). | — |
| A03 | Inyección (XSS, SQL) | ✅ Bien, con una reserva | `esc()` probado con 500 entradas aleatorias. Las pruebas E2E de XSS pasan, y la simulación con `<img onerror>` y `<svg onload>` no ejecutó nada. El SQL va por RPC y PostgREST, sin concatenar texto. | La CSP permite `'unsafe-inline'` en scripts porque el juego es un HTML con scripts en línea. Quitarlo exige moverlos a archivos o usar *nonces*. |
| A04 | Diseño inseguro | ⚠️ Aceptable | El XP y las vidas viven en el teléfono y se pueden manipular. Lo que compite (la liga) usa puntos validados en el servidor con tope por operación. | Confirmar en el piloto que la liga solo lee puntos del servidor. |
| A05 | Configuración insegura | ✅ Bien | CSP obligatoria, `nosniff`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`. Vercel solo publica `public/`, así que documentos, SQL y el anexo de claves no salen a internet (prueba de vulnerabilidades). Los bocetos no se indexan. | No se pudo comprobar si GitHub Pages está activo (el entorno no deja consultarlo). Revisar en GitHub → Settings → Pages. |
| A06 | Componentes vulnerables | ✅ Bien | `npm audit`: 0 vulnerabilidades. `supabase-js` va servido desde `public/vendor/`, con la CDN como respaldo y versión fija (2.119.2). | La función `enviar-push` importa `supabase-js@2` sin versión exacta desde esm.sh: fijarla. |
| A07 | Fallas de autenticación | ✅ Bien | Contraseña de mínimo 8 caracteres con letras y números (configurado hoy). Correo confirmado. Límite de intentos del lado de Supabase. | La protección contra contraseñas filtradas solo existe en el plan Pro. |
| A08 | Integridad de software y datos | ⚠️ Mejorable | El service worker sube de versión con cada cambio. El respaldo de la CDN no lleva SRI (`integrity`). | Agregar `integrity` al script de respaldo de jsdelivr. |
| A09 | Registro y monitoreo | ⚠️ Débil | Existe la tabla `auditoria`, con RLS, pero tiene 0 filas: no se registran acciones sensibles. | Registrar en `auditoria` los cambios de rol, plan y baneos (zona de Mistral). Revisar los registros de Vercel y Supabase cada semana durante el piloto. |
| A10 | SSRF | ⚠️ Mejorable | `enviar-push` hace peticiones a la dirección (`endpoint`) que guarda cada usuario en `push_suscripciones`, y no hay restricción del dominio. Un usuario con sesión podría registrar una dirección arbitraria y la función le enviaría un POST cifrado. El impacto es bajo: corre en la infraestructura de Supabase y sin respuesta útil. | Limitar `endpoint` a los servicios de push conocidos (FCM, Mozilla, Windows, Apple) con un `CHECK` en SQL (zona de Mistral) y validarlo también en la función. |

**Avisos del asesor de Supabase:**
- `rs_mi_plan` y `rs_registrar_puntos` son SECURITY DEFINER ejecutables por usuarios con
  sesión. Es intencional y están aceptados.
- La protección contra contraseñas filtradas pide el plan Pro. Aceptado.

## 4. Pruebas

| Batería | Resultado | Novedad de hoy |
|---|---|---|
| Unitarias (`npm run test:unit`) | 22 de 22 | +4 pruebas de `normU` y del aviso de banco caído (`tests/unit/datos-usuario.test.cjs`). |
| Seguridad estática (`tests/seguridad.cjs`) | 40 de 40 | — |
| Vulnerabilidades en ejecución (`tests/vulnerabilidades.cjs`) | 30 de 30 | **Nueva** y dentro de `npm test`. Ataca el servidor con 8 variantes de path traversal, 8 archivos internos y métodos de escritura, y comprueba la CSP en las 10 páginas publicadas. |
| `npm audit` | 0 vulnerabilidades | — |
| E2E con Playwright | 45 de 45 | +5 pruebas de fallas (`tests/e2e/fallas.spec.js`). |
| Lighthouse móvil, juego | Rendimiento 86–91, accesibilidad 100, buenas prácticas 100 | — |

## 5. Qué mejorar, por área

| Área | Mejora | Prioridad | Quién |
|---|---|---|---|
| Contenido | Explicaciones propias para los 1.530 distractores de `GENPRO` | Alta | Claude o Mistral |
| Contenido | Gráficas o tablas en Matemáticas y Ciencias: hoy todo es texto | Media | Contenido |
| Seguridad | `CHECK` de dominio en `push_suscripciones.endpoint` (A10) | Media | Mistral (SQL) |
| Seguridad | Escribir en `auditoria` los cambios de rol, plan y baneos (A09) | Media | Mistral (SQL) |
| Seguridad | Fijar la versión de `supabase-js` en `enviar-push` (A06) y SRI en el respaldo de la CDN (A08) | Baja | Claude |
| Seguridad | Quitar `'unsafe-inline'` de la CSP (A03) | Baja, grande | Después del piloto |
| Experiencia | Avisar cuando no se puede guardar el progreso (almacenamiento lleno o bloqueado) | Media | Claude |
| Experiencia | Avisar al recargar en mitad de una lección | Baja | Claude |
| Experiencia | Decidir si el contador de vidas se muestra fuera del modo reto | Baja | Dueña |
| Rendimiento | Cargar el banco de forma asíncrona para pasar de 90 estable | Baja, grande | Después del piloto |
| Datos | Revisar en el piloto que `rs_ops_puntos` crezca, es decir, que la liga use el servidor | Alta en el piloto | Claude (lectura) |
| Legal | Proteger la idea (registro de software y marca) antes de mostrarla al público | Alta | Dueña |
