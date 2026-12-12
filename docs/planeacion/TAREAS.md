# Tareas de planeación

Estado: `Pendiente`, `En curso`, `Hecho`, `Bloqueado`. Actualizar responsable y evidencia cuando el equipo asigne cada tarea.

| ID | Tarea | Estado | Responsable | Evidencia / notas |
|---|---|---|---|---|
| P00 | Crear repositorio privado y organizar los materiales revisados. | Hecho | Copilot | https://github.com/Tonystank2010/reto-saber |
| P01 | Revisar y catalogar demos y documentos recibidos. | Hecho | Copilot | `docs/REVISION-MATERIALES.md` |
| P02 | Recoger ideas de Claude mediante el usuario y contrastarlas con el brief. | Pendiente | Usuario + equipo | No hay sincronización directa entre IA. |
| P03 | Definir fases y prioridad para Saber 11, Saber Pro y Saber TyT. | Hecho | Dueña | Decisión de la dueña (10-dic-2026): **fase 1, ya:** piloto con un grupo pequeño de Saber 11. **Fase 2, enero de 2027:** Saber Pro y Saber TyT, si el piloto muestra que la gente vuelve al día siguiente (señal 1 de `docs/piloto/SENALES.md`). Los tres exámenes siguen disponibles en el juego; la prioridad de contenido, revisión docente y medición es Saber 11. |
| P04 | Acordar público, recorrido y criterios de éxito del piloto. | En curso | Dueña | Decidido (10-dic): **15 estudiantes de Saber 11 durante 3 días**. Criterio de éxito sugerido en `docs/piloto/SENALES.md`: al menos 6 de los 15 (40 %) vuelven al día siguiente. Falta la fecha de inicio y el canal de invitación (`docs/piloto/PROTOCOLO-BETA.md`). |
| P05 | Confirmar estado/fechas de beta y definir protocolo, invitaciones y salvaguardas de privacidad. | Pendiente | Equipo + acudientes | Verificar primero si ya hubo invitaciones; las fechas de octubre de 2026 de la guía pueden estar vencidas. No asumir que la beta se realizó. Usar datos ficticios; revisar propuestas en `IDEAS.md`. |
| P06 | Resolver contradicciones de precios, descuentos y mensajes de marketing. | Pendiente | Equipo | Los planes visibles se consideran borradores; no publicar ni cobrar. |
| P07 | Aprobar el alcance antes de empezar pruebas y desarrollo. | Pendiente | Equipo | No iniciar implementación sin acuerdo explícito. |
| P08 | Al iniciar desarrollo autorizado, ocultar la interfaz de planes pagos y mantener pagos/premium fuera de alcance. | Pendiente | Equipo de desarrollo | Requiere autorización para entrar en desarrollo; no crear cobros hasta autorización expresa. |
| P09 | Tras validar el piloto, ampliar y revisar banco de preguntas originales. | Pendiente | Equipo de contenido | Alinear cada prueba a su estructura vigente y revisar respuestas/explicaciones. |
| P10 | Evaluar una rutina de racha, repaso de errores y meta personal. | Pendiente | Equipo de producto | Propuestas en `IDEAS.md`; no son parte del alcance aprobado. |
| P11 | Confirmar política de acceso y titularidad del repositorio y revisar la clave de protección del simulador. | Pendiente | Equipo + administrador del archivo | La revisión sugiere validar la titularidad deseada y retirar claves expuestas antes de distribuir el simulador. No guardar claves aquí. |
| P12 | Probar la plantilla de pregunta original y acordar el flujo de doble revisión. | Pendiente | Equipo de contenido | `contenido/PLANTILLA-PREGUNTA.md`; adaptar por prueba/módulo sin copiar preguntas oficiales. |

## Entregables de código v86–v98

“Hecho” acredita que el cambio está fusionado en `main`, no que se haya desplegado o que una migración se haya aplicado. La evidencia disponible en `main` identifica v86, v86.1, v86.2 y v90–v98; no hay evidencia diferenciada para v87–v89, así que no se registran como entregas.

| ID | Entrega | Estado | Responsable | Evidencia / notas |
|---|---|---|---|---|
| v86 | Registro de puntos mediante `rs_registrar_puntos`, con una operación por evento y sin totales propuestos por el cliente. | Hecho | Mistral | PR [#87](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/87) fusionado. La migración está versionada; no se afirma que se haya aplicado en producción. |
| v86.1 | Serialización de la cola de puntos y eliminación de operaciones confirmadas por su identificador. | Hecho | Mistral | PR [#92](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/92) fusionado; comprobaciones estáticas añadidas a `tests/v63-bloques.cjs`. |
| v86.2 | Retención de operaciones ante errores recuperables y avance tras rechazos definitivos; lectura de liga tolerante a datos malformados. | Hecho | Mistral | PR [#93](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/93) fusionado; el PR registra pruebas Playwright y locales. |
| v90 | Mapa de áreas con forma de cerebro de circuitos. | Hecho | Equipo | PR [#94](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/94) fusionado; el código está en `public/juego/Reto-Saber.html`. |
| v91 | Camino de lecciones como tarjetas y persistencia de pestaña, examen, área y subpestaña de Perfil al refrescar. | Hecho | Equipo | PR [#98](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/98) fusionado; hay una comprobación estructural en `tests/v63-bloques.cjs`. |
| v92 | Cuentos y preguntas en español para Lectura Crítica, y en inglés para Inglés. | Hecho | Equipo | PR [#102](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/102) fusionado; incluye pruebas estructurales en `tests/v63-bloques.cjs`. |
| v93 | Landing y simulacro oficial solo en computador; modo E2E sin nube por defecto. | Hecho | Equipo | PR [#103](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/103) fusionado. La ejecución de E2E no acredita un despliegue. |
| v94 | Botones redondeados y tarjeta de nube en Perfil › Ajustes. | Hecho | Equipo | PR [#104](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/104) fusionado; el código está en `public/juego/Reto-Saber.html`. |
| v95 | Sustitución de emojis por iconos SVG y símbolos tipográficos permitidos en juego, landing y documentos principales. | Hecho | Equipo | PR [#104](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/104) fusionado; comprobación `v95` en `tests/v63-bloques.cjs`. |
| v96 | Refresco automático de la tarjeta de nube cuando termina la restauración asincrónica de la sesión. | Hecho | Equipo | PR [#109](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/109) fusionado; comprobación `v96` en `tests/v63-bloques.cjs`. |
| v97 | CSP obligatoria y resumen en una línea de las lecciones bloqueadas del camino. | Hecho | Equipo | PR [#128](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/128) fusionado; incluye pruebas E2E para CSP y lecciones bloqueadas. |
| v98 | Estado de notificaciones push persistente, hasta 3 recordatorios diarios sin hostigar y retiro de la caja de herramientas Icfes. | Hecho | Equipo | PR [#129](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/129) fusionado; incluye pruebas de estado push y reglas de recordatorios. |

## Cambios confirmados el 2 y 3 de diciembre

- **2 de diciembre:** se decidió mantener el simulacro a medida también en celular, exigir la CSP
  obligatoria, no incluir el correo autorizado en el juego y limitar los recordatorios push a un
  máximo de tres al día. PRs [#128](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/128)
  y [#129](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/129); decisiones registradas
  en `DECISIONES.md`.
- **3 de diciembre:** PR [#147](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/147)
  corrigió la XP semanal mostrada para cuentas de nube y evitó duplicar una cuenta local con el mismo
  nombre. El mismo PR registra la aplicación y verificación de M9 descritas en `supabase/README.md`.

## Cambios confirmados el 5 de diciembre

Todo lo siguiente está fusionado en `main` (PRs
[#182](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/182),
[#183](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/183) y
[#184](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/184)); las migraciones nuevas
siguen en archivo, sin aplicar (ver `supabase/README.md`).

- **Preguntas sin nombres propios ni clones:** 36 preguntas de Saber 11 se reescribieron para
  retirar nombres propios y clones, y el banco ordena por forma con un clon por ciclo que se turna
  (`CLON-1` → `CLON-2`). Comprobación: `tests/v21-unicidad.cjs`.
- **M1 — explicaciones de GENPRO:** los 1.530 distractores de las 510 preguntas generadas quedaron
  con explicación propia (antes compartían 126 textos entre las cinco áreas). Comprobación:
  `tests/explicaciones-genpro.cjs`.
- **M3 — avisos de guardado:** el juego avisa cuando el progreso no se puede guardar y al recargar
  a mitad de una lección. Prueba E2E: `tests/e2e/avisos-progreso.spec.js`.
- **Service worker:** la caché quedó en `rscp-v90` (`public/sw.js`).
- **Regla de aplicación de migraciones:** la migración `20261205100000` nunca se aplica sola; deja
  a los estudiantes sin poder activar avisos. Se aplica junto con `20261205120000`, en ese orden y
  con backup (instrucción vigente en `supabase/README.md` y en el plan del 10 de diciembre).

## Cambios confirmados el 10 y 11 de diciembre

Todo lo siguiente está fusionado en `main` (PRs [#211](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/211), [#213](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/213) y [#214](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/214), rama de Claude del 11-dic). Las migraciones nuevas del 10 y 11 de diciembre siguen en archivo, **sin aplicar** (ver `supabase/README.md` y la revisión M11 en `docs/calidad/REVISION-M11.md`): aplicarlas es tarea de la dueña, con respaldo previo y en el orden recomendado (lote `20261211100000` → `113000` → `114000` → `116000`).

- **Piloto decidido (10-dic):** 15 estudiantes de Saber 11 durante 3 días; criterio de éxito: al menos 6 de 15 vuelven al día siguiente (`docs/piloto/SENALES.md`). Falta fecha de inicio y canal de invitación (`docs/piloto/PROTOCOLO-BETA.md`).
- **Registro de estudiantes solo con llave (juego v102):** ninguna cuenta de estudiante se crea sin una llave activa `RS-XXXX-XXXX-XXXX`; la llave se valida y se gasta en el servidor (`privado.rs_exigir_llave`). El juego no contiene correos ni claves. Guía: `docs/ACUDIENTES-Y-LLAVES.md`.
- **Acudientes para menores:** al registrar un menor se exige un acudiente distinto del propio estudiante; el acudiente consulta el avance por token (nombre, grado y conteos; nunca correos ni identificadores) y recibe un resumen semanal. Página: `public/acudiente.html`.
- **Cronómetro con estrellas por tiempo:** en las lecciones el tiempo no se acaba, pero las estrellas dependen de los aciertos y de cuánto se tarda; en el Repaso y en los Cuentos no hay límite de tiempo (los cuentos no muestran tiempo). Con opción de duplicar los tiempos por accesibilidad.
- **Pie de todas las pestañas:** «Práctica para pruebas oficiales · Preguntas de práctica creadas por Reto 5aber · Sin afiliación al ICFES. Uso licenciado. Prohibida su copia o redistribución.».
- **Términos y condiciones 2.1 (11-dic):** agrega el aviso de uso licenciado del numeral 7 y la prohibición de copia o redistribución (`public/legal/terminos.html`, fuente `docs/legal/TERMINOS-v2-FUENTE.md`). Queda pendiente la revisión jurídica antes de operar con usuarios reales a escala.

La hoja `planning/business/Empresa5_Guia_ABC_y_Misiones.xlsx` contiene un tablero de gestión más amplio. Sus estados, fechas, responsables y ejemplos deben ser confirmados por el equipo antes de tratarlos como vigentes.
