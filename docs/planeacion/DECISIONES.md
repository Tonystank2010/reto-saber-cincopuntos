# Registro de decisiones

Solo se registran aquí decisiones confirmadas por el usuario/equipo. Las propuestas y temas por resolver se mantienen en `PROYECTO.md` y `TAREAS.md`.

| Fecha | Decisión | Alcance / motivo |
|---|---|---|
| 2026-10-20 | El repositorio central del proyecto será privado. | El usuario eligió visibilidad privada. |
| 2026-10-20 | La planeación contemplará Saber 11, Saber Pro y Saber TyT. | Los tres exámenes se incluyen en la propuesta; esto no decide desarrollo o lanzamiento simultáneo. |
| 2026-10-20 | No se desarrollará la parte de planes pagos todavía. | Al comenzar la fase de desarrollo, ocultar botones, precios, enlaces y pantallas de planes pagos. No implementar pagos ni funciones premium hasta autorización expresa. |
| 2026-10-20 | Claude aporta ideas y Copilot organiza la planeación; la persona usuaria hace de puente. | Las IA no pueden comunicarse ni sincronizarse directamente. Las decisiones finales corresponden al equipo humano. |
| 2026-10-20 | Preparar un demo HTML local para explorar los conceptos discutidos. | Autorización limitada a un archivo descargable con datos ficticios; no autoriza el desarrollo del producto, infraestructura, un piloto, pagos ni funciones premium. |
| 2026-11-21 | Preparar el repositorio para desplegar el demo estático en Vercel. | Alcance limitado a `web/index.html` como raíz del sitio; no implica cuentas reales, backend, pagos ni autorización para un piloto. |
| 2026-11-30 | La liga pública será visible solo para usuarios autenticados (`authenticated`), no para usuarios anónimos (`anon`). | Confirmado explícitamente por el dueño en el [comentario de H4](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/85#issuecomment-7294933402) del [PR #85](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/85). La decisión no acredita su aplicación ni despliegue en producción. |
| 2026-11-30 | Activar la puntuación server-side mediante `rs_registrar_puntos`. | Confirmado explícitamente por el dueño en el [comentario de H5](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/87#issuecomment-7294934010) del [PR #87](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/87). La decisión no acredita la aplicación de la migración ni el despliegue del juego en producción. |
| 2026-12-02 | La CSP del sitio será obligatoria, no solo de reporte. | La política se aplica también al servidor E2E; PR [#128](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/128). La revisión de la consola de producción permanece pendiente en el plan. |
| 2026-12-02 | El simulacro a medida se mantiene disponible también en celulares. | Decisión registrada en `PLAN-2026-12-03.md`; la implementación y pruebas asociadas están en PR [#128](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/128). |
| 2026-12-02 | El correo autorizado no se incluirá en el juego; la autorización se consulta en el servidor. | El cliente usa `rpc('rs_mi_plan')` y no contiene correos; evidencia de estado en `PLAN-2026-12-03.md`. |
| 2026-12-02 | Los recordatorios push se limitarán a un máximo de tres franjas al día, con reglas para evitar avisos innecesarios. | PR [#129](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/129); el estado de despliegue se documenta por separado del cambio de código. |
| 2026-12-03 | La liga pasa a `rpc('rs_liga')`; M9 se registra como aplicada y verificada solo tras la comprobación de producción. | La dueña aplicó y verificó la migración el 3 de diciembre; evidencia de solo lectura en `supabase/README.md` y cambios integrados en PR [#147](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/147). |

## Pendiente de decisión

- Nombre definitivo de la marca y del producto.
- Prioridad y fases de desarrollo para los tres exámenes.
- Alcance del primer piloto y público participante.
- Oferta comercial, precios y descuentos (no publicar ni cobrar por las propuestas de los prototipos).
- Reglas finales de beta, privacidad, consentimiento y manejo de comentarios.
