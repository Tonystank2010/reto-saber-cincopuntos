# Revisión G3 — Accesibilidad de «Comprar monedas» y «Mi plan»

Fecha de la primera versión: 11 de diciembre de 2026
Fecha de la medición: 13 de diciembre de 2026
Agente: Grok
Prueba que lo mide: `tests/e2e/accesibilidad-monedas-plan.spec.js`

## Cómo se midió

`npx playwright test tests/e2e/accesibilidad-monedas-plan.spec.js`

La prueba crea una cuenta local, abre las dos tarjetas y corre axe-core con las
etiquetas WCAG 2.1 A y AA, primero en la tarjeta y después en toda la pantalla.
Además mide dos cosas que axe no ve: el área táctil de cada control y el foco visible
con tabulación real (el foco puesto por código no cuenta, porque el juego usa `:focus-visible`).

## Resultado medido

| Pantalla | Reglas axe | Fallos | Controles | Área táctil menor de 44 px | Foco visible | Anuncios (`aria-live`) |
|---|---|---|---|---|---|---|
| Comprar monedas (tarjeta) | 60 | 0 | 6 | 0 | 0 de 0 | 0 |
| Comprar monedas (pantalla) | 63 | 0 | — | — | — | — |
| Mi plan (tarjeta) | 60 | 0 | 6 | 0 | 4 de 4 | 0 |
| Mi plan (pantalla) | 62 | 0 | — | — | — | — |

No hay infracciones de contraste, etiquetas, roles, idioma ni foco. Las dos tarjetas
cumplen lo que axe puede comprobar de WCAG 2.1 A y AA.

## Fallos y huecos reales

1. **Comprar monedas no se puede recorrer con el teclado (informativo, no es error).**
   Los seis paquetes están desactivados mientras no haya pasarela de pago, y un botón
   desactivado no recibe foco. La tarjeta no tiene ningún control enfocable. Cuando se
   active el cobro hay que repetir esta medición; entonces sí habrá controles.

2. **Ninguna de las dos tarjetas anuncia cambios de estado (`aria-live` = 0).**
   Es el hueco de verdad. Cuando exista el pago, mensajes como «procesando pago», «pago
   aprobado» o «error al registrar la tarjeta» no se anuncian a un lector de pantalla.
   Recomendación: un `div` con `role="status"` dentro de cada tarjeta, y `role="alert"`
   para los errores.

3. **El aviso «Próximamente» está dentro del texto de cada botón desactivado.**
   Un lector de pantalla lo lee como parte del nombre del botón («100 monedas
   Próximamente»). Es aceptable, pero al activar los pagos conviene mover ese aviso a un
   texto aparte y dejar el nombre del botón limpio.

## Lo que ya estaba bien

- Área táctil: los seis controles de cada tarjeta miden 44 px o más.
- Foco: los cuatro planes de «Mi plan» y su botón muestran un cambio visible de estilo
  al recorrerlos con Tab.
- Contraste y estructura: axe no encuentra fallos en las dos pantallas completas.

## Cómo mantenerlo

La prueba corre con el resto del E2E (`npx playwright test`) y falla si aparece una
infracción seria o crítica en estas dos tarjetas o en sus pantallas. Los recuentos de
área táctil, foco y anuncios se imprimen en la salida; no hacen fallar la prueba porque
hoy no hay fallos que corregir en esos puntos.

No se modificó el juego. Solo se agregó la prueba y este informe.
