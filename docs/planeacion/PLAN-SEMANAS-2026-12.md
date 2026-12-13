# Plan de tres semanas · 3 al 20 de diciembre de 2026

Preparado el 2 de diciembre de 2026 (hora de Colombia). Es la guía para los planes diarios
(`PLAN-<fecha>.md` y el issue `plan-diario`): cada noche, Claude toma de aquí las tareas del día
siguiente y lleva lo que haya quedado pendiente. Las reglas de `PLAN-ACCION-AGENTES.md` no
cambian: los agentes no aplican SQL remoto, no guardan secretos y un PR por tarea.

## Punto de partida (actualizado el 3 de diciembre)

- **Juego:** v98 en producción en Vercel. CI, E2E (18/18) y pruebas RLS locales en verde.
- **Supabase:** migraciones 131–136, 141000, 142000 y `20261203100000` registradas como aplicadas;
  M9 (`20261204100000_liga_funcion.sql`) aplicada y verificada por la dueña el 3 de diciembre.
  `enviar-push` v6 está desplegada; las fechas exactas de 142000 y `20261203100000` siguen pendientes
  de confirmación de la dueña.
- **Pendientes de fondo:** el deploy a GitHub Pages falla en cada push; falta revisar la consola de
  producción con la CSP obligatoria; nadie revisó aún las 840 preguntas originales del banco; el
  piloto (quién, cuándo, con qué permisos) no está decidido.

## Objetivo de cada semana

| Semana | Objetivo | Se considera lograda cuando |
|---|---|---|
| 1 · jue 3 a dom 6 | **Avisos funcionando y CI limpio** | Llegan los recordatorios en el celular, CI sin rojos en `main` y el plan de agentes con estados reales |
| 2 · lun 7 a dom 13 | **Seguridad y contenido** | El linter de seguridad sin ERROR, una muestra del banco revisada por docentes y la Liga probada con personas reales |
| 3 · lun 14 a dom 20 | **Listos para un piloto pequeño** | Decisión del piloto tomada, consentimiento y política de datos listos, y una guía corta para estudiantes y acudientes |

El martes 8 de diciembre es festivo en Colombia: ese día solo hay supervisión.

## Ritmo acelerado (decidido el 3 de diciembre): todo listo el 15 de enero

La dueña pidió terminar a mitad de enero o antes. El tablero "Avance Reto 5aber" marcaba 57 % el
3 de diciembre; lo que más pesa en lo que falta depende de personas (docentes y decisiones), así
que el cambio principal es **adelantar todo lo que espera a alguien** y hacer en paralelo lo que
antes iba en fila. Lo de abajo manda sobre las semanas 2 y 3 cuando se contradigan.

| Hito | Antes | Ahora | Quién destraba |
|---|---|---|---|
| Docentes revisores elegidos | semana 2 | **viernes 5 dic** | Dueña |
| Hoja de revisión (120 preguntas originales) | semana 2 | **viernes 5 dic** | Claude |
| Accesos directos y número sobre el ícono | semana 2 | **4 y 5 dic** | Claude |
| M9 (Liga sin `SECURITY DEFINER`) | semana 2 | **Hecho el 3 dic**; aplicada y verificada en producción | Mistral, dueña |
| Decisión del piloto (P03/P04) y consentimiento | semana 3 | **viernes 12 dic** | Dueña; Claude deja el borrador el 9 |
| Piloto pequeño de Saber 11 | después del 20 | **lunes 15 dic** | Dueña |
| Banco curado de Saber Pro y TyT (unas 500 preguntas con explicación de cada opción, áreas compartidas) | sin fecha | **Claude redacta 100 por día del 4 al 10 dic**; revisión docente del 11 dic al 9 ene | Claude, docentes |
| 20 preguntas originales de Comunicación Escrita y 20 de Inglés (Saber 11) | sin fecha | **6 dic** | Claude |
| Saber Pro y TyT abiertos al piloto | sin fecha | **lunes 12 ene** | Dueña |
| Cierre: batería completa, Lighthouse y lista "listo / no listo" | 20 dic | **15 ene** | Claude |

### Meta del 31 de diciembre: 85 % en todos los pilares del tablero

Decidida por la dueña el 3 de diciembre. Cada pilar es el promedio de sus criterios en el tablero
"Avance Reto 5aber" (`tools/metricas-avance.cjs`); esto es lo mínimo que debe cumplirse:

| Pilar | Hoy | Lo que lo lleva a 85 % o más |
|---|---|---|
| Saber 11 | 66 % | Revisión docente del banco (P09) **y** fase y prioridad definidas (P03); 20 preguntas originales de Inglés |
| Saber Pro | 49 % | P09 y P03, 20 originales de Comunicación Escrita y al menos 100 preguntas curadas con explicación de cada opción |
| Saber TyT | 49 % | Lo mismo que Saber Pro (comparten áreas y banco) |
| Interfaz | 54 % | Accesos directos, número sobre el ícono, accesibilidad revisada y 30 pruebas E2E |
| Seguridad | 50 % | M9 aplicada, backup y recuperación (H3) **y** protección de contraseñas filtradas (H2). Con 6 criterios, 5 de 6 da 83 %: sin H2 no llega |
| Pruebas | 100 % | Mantenerlo |
| Plan de trabajo | 30 % | 21 de 22 tareas del plan de agentes y 14 de 18 del plan de tres semanas |

H2 solo existe en el plan pago de Supabase. Si la dueña no lo contrata, Seguridad se queda en 83 %
y hay que decidir si se acepta o si se reemplaza H2 por otra protección medible.

Reglas para sostener el ritmo:
- Cada noche el plan diario toma de esta tabla; lo que se atrase un día se vuelve la primera tarea
  del siguiente y aparece en el resumen nocturno.
- Mistral y Copilot reciben una tarea por día como mínimo; si un agente pasa un día sin entregar,
  Claude toma la tarea (salvo SQL, que sigue siendo de Mistral y lo aplica la dueña).
- La revisión docente se hace por lotes de 50 preguntas por docente y día hábil, con la hoja que
  prepara Claude; lo marcado se corrige al día siguiente.
- Riesgo conocido: vacaciones de fin de año (24 dic a 6 ene). Conviene acordar con los docentes
  cuántos lotes pueden revisar en esas fechas; si no pueden, la fecha de Saber Pro y TyT pasa a
  depender de ellos, no del desarrollo.
- Fuera del alcance de esta fecha: protección de contraseñas filtradas (plan pago de Supabase).

---

## Semana 1 · jueves 3 a domingo 6 de diciembre

### Jueves 3 — avisos y CI
Detalle en `PLAN-2026-12-03.md`.
- **Dueña:** redesplegar `enviar-push`, backup y migración `20261203100000_push_franjas.sql`;
  comprobar el botón de notificaciones en el celular; Liga en el celular; decidir sobre GitHub
  Pages.
- **Mistral:** prueba pgTAP de `rs_push_franja` (permisos y franja no válida).
- **Copilot:** quitar el deploy a Pages si se aprueba; v97 y v98 en `TAREAS.md`.
- **Claude:** verificar los jobs y el primer envío de las 9:15 a. m. con lecturas.

### Viernes 4 — medir los avisos
- **Claude:** revisar los tres envíos del jueves (código 200, cuántos candidatos y enviados por
  franja) y ajustar textos o reglas si algo no cuadra.
- **Copilot:** E2E de la frecuencia: con la opción "Solo si mi racha está en peligro" guardada,
  recargar y comprobar que sigue elegida.
- **Mistral:** en `supabase/README.md`, sumar la 142000 y la `20261203100000` al estado de
  producción (con fecha, cuando la dueña confirme), sin SQL remoto.
- **Dueña:** contar si recibió avisos y a qué hora.

### Sábado 5 y domingo 6 — revisión y limpieza
- **Claude:** auditoría completa de calidad: Lighthouse (rendimiento y accesibilidad) en móvil
  sobre producción, consola sin errores con la CSP obligatoria, y lista de hallazgos para la
  semana 2.
- **Copilot:** cerrar en `PLAN-ACCION-AGENTES.md` las tareas que ya tienen evidencia (Claude deja
  los enlaces) y actualizar la tabla de scripts SQL del README (C1).
- **Entregable del fin de semana:** informe corto "Cómo está Reto 5aber" con lo que funciona, lo
  que falta y los números de uso de los avisos.

---

## Semana 2 · lunes 7 a domingo 13 de diciembre

### Seguridad (Mistral, revisión de Claude)
- [x] **M9. Liga sin vista `SECURITY DEFINER`.** Reemplazar `public.liga_publica` por la función
  `public.rs_liga()` (`SECURITY DEFINER` en un esquema no expuesto con un envoltorio público, o
  `security invoker` con una política de lectura mínima), que devuelva solo
  `nombre, liga, wk, wxp, xp, ok, tot`, con límite de filas y solo para `authenticated`. Cambiar
  la lectura del juego a `rpc('rs_liga')` (sincronizar copias y subir `CACHE_NAME`) y ampliar
  `supabase/tests/rls.sql`. *Hecho:* RLS local en verde, E2E de ligas en verde y, tras aplicarla
  la dueña, el linter de seguridad sin ERROR. PRs [#141](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/141),
  [#143](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/143) y
  [#147](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/147); aplicación y verificación
  en producción según `supabase/README.md`.
- [x] **Revisión de `enviar-push`** con la semana 1 de datos: limitar reintentos, borrar
  suscripciones vencidas (404/410) y registrar en la respuesta cuántas se borraron.
  *Hecho (código, sin desplegar):* PR [#157](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/157). Falta desplegar la función con OK de la dueña.

### Contenido (dueña y docentes, con apoyo de Claude)
- [x] **Hoja de revisión del banco:** Claude genera una hoja con una muestra de 120 preguntas
  originales (20 por área, mezcla de niveles) con columnas para "correcta / ambigua / error" y
  comentario, siguiendo `contenido/PLANTILLA-PREGUNTA.md`.
  *Hecho:* `docs/planeacion/HOJA-REVISION-BANCO.md`, PR [#155](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/155). Mistral la regenera
  con las preguntas curadas de Saber Pro y TyT (issue #149).
- [ ] **Dos docentes revisan la muestra** (P09 y P12). Claude corrige en el banco lo que marquen
  y el test `v21-unicidad` sigue en verde.

### Producto (Copilot y Claude)
- [x] **Accesibilidad:** corregir lo que salga de la auditoría del fin de semana (contraste,
  etiquetas de botones, tamaño de toque en celular) con una prueba por cada arreglo.
  *Hecho:* auditoría axe (WCAG 2.1 A/AA) en inicio, juego, lección y Perfil sin infracciones serias
  ni críticas; dos arreglos de contraste. `docs/ACCESIBILIDAD.md` y `tests/e2e/accesibilidad.spec.js`,
  PR [#152](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/152).
- [x] **Liga con personas reales:** E2E con la nube simulada que compruebe que la Liga muestra
  nombres de la nube y nunca un identificador de usuario.
  *Hecho:* `tests/e2e/liga-real.spec.js` (marca "· nube", XP semanal real, sin repetir la cuenta
  local, filtra liga y semana, nunca muestra ids) y `tests/e2e/ligas.spec.js` (nube simulada con
  XP real sin duplicar y aviso cuando falla la nube, PR [#158](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/158)).
- [x] **Accesos directos del ícono (Claude):** al mantener presionado el ícono de la app
  instalada deben salir **Lección de hoy**, **Repaso** y **Liga**. Hoy `public/manifest.json`
  ya tiene dos accesos (Repaso y Simulacro), pero apuntan a `./?ir=...`, que Vercel envía a
  `landing.html` y no al juego: no funcionan. Arreglo: URLs a `./juego/Reto-Saber.html?ir=...`,
  cambiar Simulacro por Liga, agregar Lección de hoy (abre la lección sugerida) y atender
  `ir=liga` e `ir=leccion` en el juego. Hecho cuando un E2E abre cada URL con sesión y llega a
  la pantalla correcta, y otro comprueba que las URLs del manifiesto no caen en la landing.
- [x] **Número sobre el ícono (Claude):** con la Badging API (`navigator.setAppBadge`), mostrar
  un 1 si hoy no se ha hecho ninguna lección y borrarlo al terminar la primera; también desde
  el service worker al llegar un aviso de racha. Sin efecto en navegadores que no la tienen.
  Hecho cuando una prueba unitaria cubre la regla (pendiente/no pendiente) y un E2E simula
  la API y comprueba que se llama y se borra.
  *Hecho (con un ajuste):* el número muestra las preguntas de repaso pendientes para hoy (criterio
  del issue #149) en lugar de un 1 por la lección; E2E en `tests/e2e/pwa-atajos.spec.js`, PR
  [#152](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/152). Accesos directos: Lección de hoy, Repaso y Liga con un E2E por cada uno.
- [x] **Copilot:** `TAREAS.md` y `DECISIONES.md` al día (C2) con las decisiones del 2 de
  diciembre (CSP obligatoria, simulacro a medida también en celular, sin correo en el juego,
  3 recordatorios al día). Evidencia: PRs [#128](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/128),
  [#129](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/129) y
  [#138](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/138).

### Dueña
- [x] Aplicar M9 cuando esté revisada (backup antes). Aplicada y verificada el 3 de diciembre; ver
  `supabase/README.md` y PR [#147](https://github.com/Tonystank2010/reto-saber-cincopuntos/pull/147).
- [ ] Elegir a los dos docentes revisores.

### Cierre de la semana 2 (domingo 13 de diciembre)

Logrado, con evidencia: liga sin vista `SECURITY DEFINER` y `rs_liga` en producción (PRs 141, 143, 147); hoja de revisión del banco (PR 155); accesibilidad y accesos directos del ícono (PRs 152, 158); la revisión de `push_cinco_avisos` con su corrección (PRs 278 y 281) y los avisos de liga del fin de semana (PRs 282 y 285), ambos **sin aplicar**; el banco original pasó a 1.090 preguntas con los 38 lotes de Freebuff revisados (PRs 267, 275); pruebas de accesibilidad móvil, presupuesto de rendimiento y ligas (PRs 283, 288, 289).
Sin lograr: los dos docentes revisores de la muestra (decisión de la dueña) y aplicar las migraciones pendientes (las aplica la dueña; ver `PLAN-2026-12-13.md`).
Ajuste de la semana 3: Freebuff sube a 30 lotes por día (`PLAN-PROXIMOS-DIAS-FREEBUFF.md`); se suman la tabla `retos` del duelo, la integración de las mejoras UX y el aviso © cuando la dueña elija el titular.

---

## Semana 3 · lunes 14 a domingo 20 de diciembre

### Decisiones del piloto (dueña; Claude prepara el borrador)
- [ ] **P03/P04:** quién prueba primero (recomendado: un grupo pequeño de Saber 11), cuántas
  personas y durante cuánto tiempo.
  *P03 decidido (10-dic):* fase 1 ya, con Saber 11; Saber Pro y Saber TyT en enero.
  *P04 (10-dic):* 15 estudiantes de Saber 11 durante 3 días. Falta la fecha de inicio.
- [ ] **P05:** protocolo de la beta: invitación, consentimiento del acudiente para menores,
  qué datos se guardan y cuándo se borran (la purga de 180 días ya corre a diario).
- [ ] **Tres señales a medir** (de `IDEAS.md`): regreso al día siguiente, preguntas por sesión y
  preguntas que nadie entiende. Definir cómo se miden sin datos personales.

### Preparación (Claude, Copilot y Mistral)
- [x] **Claude:** borrador de consentimiento y de la nota de privacidad para acudientes en
  `docs/`, en lenguaje sencillo, para revisión de la dueña (no es asesoría legal).
  *Hecho (borrador):* `docs/piloto/CONSENTIMIENTO-ACUDIENTES.md`. Falta que la dueña complete los
  campos, defina el correo de contacto y lo revise una persona con conocimiento jurídico.
- [x] **Copilot:** guía de una página para estudiantes ("cómo instalar la app en el celular,
  activar avisos y no perder la racha") y otra para docentes.
  *Hecho (por Claude en lugar de Copilot):* `docs/piloto/GUIA-ESTUDIANTES.md` y
  `docs/piloto/GUIA-DOCENTES.md`.
- [x] **Mistral:** vista agregada de uso para la dueña (sin nombres ni correos): personas
  activas por día y respuestas por día, solo lectura para el rol desarrollador. Migración con
  `-- VERIFICACION` y prueba pgTAP.
  *Hecho (T6, 4 de diciembre):* `supabase/migrations/20261204120000_uso_diario.sql` con
  `public.rs_uso_diario()` y prueba `supabase/tests/uso_diario.sql`, PR 169. Aplicada por la dueña
  y verificada por Claude el 4 de diciembre (`supabase/README.md`, `docs/piloto/LISTO-PARA-PILOTO.md`).
- [ ] **Claude:** pasada final de calidad antes del piloto: batería completa, Lighthouse, prueba
  en un celular real con la dueña y lista de "listo / no listo".

### Fuera de este plan (necesitan decisión o dinero)
- Planes pagos y cobros (decisión del 20 de octubre: no se desarrollan todavía).
- Dominio propio (no se compra sin decisión de la dueña).
- Protección de contraseñas filtradas y agente gestionado de Mistral (requieren plan de pago).

## Cómo se sigue este plan
- Cada noche, el plan del día siguiente sale de aquí y del pendiente del día.
- Cada domingo, Claude marca en este archivo lo logrado (con enlace a la evidencia) y ajusta la
  semana siguiente.
- Una tarea solo se marca `[x]` con evidencia: PR fusionado, prueba en verde o lectura de
  producción fechada.
