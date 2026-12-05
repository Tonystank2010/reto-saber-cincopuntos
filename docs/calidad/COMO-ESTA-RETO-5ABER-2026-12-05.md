# Cómo está Reto 5aber · fin de semana del 5 de diciembre de 2026

Informe de Claude para la dueña. Parte de `docs/calidad/INFORME-CALIDAD-2026-12-04.md` y suma lo
hecho el sábado 5 de diciembre. Corte: sábado, 11:45 a. m. (hora de Colombia).

## En una frase

El juego está listo para un piloto pequeño. Lo que falta depende de la dueña: la fase legal,
aplicar la migración M2, desplegar `enviar-push` y revisar la consola en producción (M8).

## Qué funciona

| Parte | Estado | Evidencia |
|---|---|---|
| Juego en Vercel | En producción | Despliegue de `main` en estado READY |
| Banco curado | 585 de Saber 11, 500 de Saber Pro y 505 de Saber TyT; claves balanceadas; correcta más larga en 30,1 % | `tests/claves-banco.cjs` |
| Orden de las preguntas | Cada examen tiene su propio ciclo: primero el banco curado, de Básico a Avanzado, y después la práctica y las generadas | `tests/v21-unicidad.cjs` |
| Preguntas repetidas | Ninguna se repite dentro de un ciclo. Las «iguales con otro nombre» salen una por ciclo y se turnan | `tests/v21-unicidad.cjs` |
| Nombres de personas | Fuera de las preguntas generadas, de 36 preguntas curadas de Saber 11 y de la práctica de Pro y TyT | `tests/v21-unicidad.cjs` y `tests/explicaciones-genpro.cjs` |
| Explicaciones | Cada distractor del banco curado y de la práctica de Pro y TyT (1.530) tiene su propia explicación | `tests/explicaciones-genpro.cjs` |
| Avisos de progreso | El juego avisa si no puede guardar y si se recarga a mitad de una lección | `tests/e2e/avisos-progreso.spec.js` |
| Seguridad | RLS en las 8 tablas, CSP obligatoria, 0 vulnerabilidades en `npm audit`, 30 pruebas de ataque en ejecución | `npm test` |
| Pruebas | Batería completa en verde y E2E 47 de 47 | Rama `claude/affectionate-mayer-q2tf9p` |

## Avisos push

| Día | Franja | Resultado |
|---|---|---|
| Viernes 4 | 9:15 a. m., 3:40 p. m. y 5:30 p. m. | `enviar-push` respondió 200 en las tres, sin 401 |
| Sábado 5 | 9:15 a. m. | `enviar-push` respondió 200 |
| Sábado 5 | 3:40 p. m. y 5:30 p. m. | Aún no habían corrido al cerrar este informe |

- Fuente: registros de funciones de Supabase (solo lectura).
- Falta saber **cuántos** avisos se entregaron. Esa lectura (`net._http_response`) necesita la
  aprobación de la dueña.
- Sigue pendiente que la dueña cuente si le llegaron los avisos al celular y a qué hora.

## Hecho el sábado (PR del 5 de diciembre)

1. **Preguntas pulidas.** El generador se reescribió sin nombres de personas. El ejemplo que
   enviaste («El viernes, Tomás el semáforo…») ya no existe: ahora dice «El semáforo cambió a
   rojo, ___ los carros se detuvieron» y la respuesta es «así que». Además, las preguntas siguen
   un orden de nivel por examen.
2. **M1:** 1.530 explicaciones propias en la práctica de Pro y TyT. Antes eran 126 repetidas.
3. **M2:** la dueña fusionó la versión de Mistral (PR 182), pero tiene un error: el CHECK usa
   una función sin permiso para los estudiantes, así que nadie podría activar los avisos. La
   corrección `20261205120000_push_endpoint_correccion.sql` la reemplaza y está probada en un
   Postgres local. **Ninguna de las dos está aplicada.**
4. **C1:** tabla de las 15 migraciones con su estado en `supabase/README.md` y cierre de tareas
   en `PLAN-ACCION-AGENTES.md`.
5. **M3:** avisos de guardado y de lección perdida.
6. **`enviar-push`:** versión fija de `supabase-js` y solo envía a servicios de push conocidos.
   **No está desplegada.**

## Qué falta (en orden)

| # | Tarea | Quién | Por qué importa |
|---|---|---|---|
| 1 | Fase legal: L1 DNDA, L2 marca, L3 acuerdo con docentes y L4 términos | Dueña | Bloquea todo lo público, incluidas las hojas para docentes |
| 2 | Revisar y fusionar el PR del 5 de diciembre | Dueña | Lleva al juego las preguntas pulidas |
| 3 | Aplicar `20261205100000` y enseguida `20261205120000_push_endpoint_correccion.sql` (con backup); nunca la primera sola | Dueña | Cierra A09 y A10 sin romper los avisos |
| 4 | Autorizar el despliegue de `enviar-push` | Dueña | Lleva el filtro de direcciones a producción |
| 5 | Abrir el sitio en un computador, pulsar F12 y confirmar que no hay errores de CSP | Dueña | Cierra M8. El entorno de Claude no llega al sitio |
| 6 | 20 preguntas originales de Comunicación Escrita y 20 de Inglés (meta del 6 de diciembre) | Claude, con visto bueno de la dueña | Van al banco original, que es el documento para el registro: la dueña decide si se agregan antes o después de radicar |
| 7 | SRI en el respaldo de la CDN de `supabase-js` | Claude | El entorno no deja descargar el archivo para calcular el hash; se hace desde un equipo con acceso |
| 8 | Contar avisos entregados y decidir sobre el contador de vidas y GitHub Pages | Dueña | Decisiones pendientes del plan |

## Riesgos

- Sin usuarios reales todavía: 4 cuentas de prueba. El piloto dirá si el orden de las preguntas
  y los avisos funcionan con estudiantes.
- GitHub Actions no corre hasta el 1 de enero por facturación: la batería local es la prueba.
- Estas recomendaciones legales son orientativas y no reemplazan la asesoría de un abogado.
