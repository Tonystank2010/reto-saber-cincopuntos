# Plan de tres semanas · 3 al 20 de diciembre de 2026

Preparado el 2 de diciembre de 2026 (hora de Colombia). Es la guía para los planes diarios
(`PLAN-<fecha>.md` y el issue `plan-diario`): cada noche, Claude toma de aquí las tareas del día
siguiente y lleva lo que haya quedado pendiente. Las reglas de `PLAN-ACCION-AGENTES.md` no
cambian: los agentes no aplican SQL remoto, no guardan secretos y un PR por tarea.

## Punto de partida (verificado el 2 de diciembre)

- **Juego:** v98 en producción en Vercel. CI, E2E (18/18) y pruebas RLS locales en verde.
- **Supabase:** migraciones 131–136, 141000 y 142000 aplicadas; `rs-purga` y
  `rs-racha-diaria` corren a diario. Falta aplicar los recordatorios del día (`20261203100000`)
  y redesplegar `enviar-push`.
- **Pendientes de fondo:** el deploy a GitHub Pages falla en cada push; queda un ERROR del linter
  (`liga_publica` como vista `SECURITY DEFINER`); nadie revisó aún las 840 preguntas originales
  del banco; el piloto (quién, cuándo, con qué permisos) no está decidido.

## Objetivo de cada semana

| Semana | Objetivo | Se considera lograda cuando |
|---|---|---|
| 1 · jue 3 a dom 6 | **Avisos funcionando y CI limpio** | Llegan los recordatorios en el celular, CI sin rojos en `main` y el plan de agentes con estados reales |
| 2 · lun 7 a dom 13 | **Seguridad y contenido** | El linter de seguridad sin ERROR, una muestra del banco revisada por docentes y la Liga probada con personas reales |
| 3 · lun 14 a dom 20 | **Listos para un piloto pequeño** | Decisión del piloto tomada, consentimiento y política de datos listos, y una guía corta para estudiantes y acudientes |

El martes 8 de diciembre es festivo en Colombia: ese día solo hay supervisión.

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
- [ ] **M9. Liga sin vista `SECURITY DEFINER`.** Reemplazar `public.liga_publica` por la función
  `public.rs_liga()` (`SECURITY DEFINER` en un esquema no expuesto con un envoltorio público, o
  `security invoker` con una política de lectura mínima), que devuelva solo
  `nombre, liga, wk, wxp, xp, ok, tot`, con límite de filas y solo para `authenticated`. Cambiar
  la lectura del juego a `rpc('rs_liga')` (sincronizar copias y subir `CACHE_NAME`) y ampliar
  `supabase/tests/rls.sql`. *Hecho:* RLS local en verde, E2E de ligas en verde y, tras aplicarla
  la dueña, el linter de seguridad sin ERROR.
- [ ] **Revisión de `enviar-push`** con la semana 1 de datos: limitar reintentos, borrar
  suscripciones vencidas (404/410) y registrar en la respuesta cuántas se borraron.

### Contenido (dueña y docentes, con apoyo de Claude)
- [ ] **Hoja de revisión del banco:** Claude genera una hoja con una muestra de 120 preguntas
  originales (20 por área, mezcla de niveles) con columnas para "correcta / ambigua / error" y
  comentario, siguiendo `contenido/PLANTILLA-PREGUNTA.md`.
- [ ] **Dos docentes revisan la muestra** (P09 y P12). Claude corrige en el banco lo que marquen
  y el test `v21-unicidad` sigue en verde.

### Producto (Copilot y Claude)
- [ ] **Accesibilidad:** corregir lo que salga de la auditoría del fin de semana (contraste,
  etiquetas de botones, tamaño de toque en celular) con una prueba por cada arreglo.
- [ ] **Liga con personas reales:** E2E con la nube simulada que compruebe que la Liga muestra
  nombres de la nube y nunca un identificador de usuario.
- [ ] **Accesos directos del ícono (Claude):** al mantener presionado el ícono de la app
  instalada deben salir **Lección de hoy**, **Repaso** y **Liga**. Hoy `public/manifest.json`
  ya tiene dos accesos (Repaso y Simulacro), pero apuntan a `./?ir=...`, que Vercel envía a
  `landing.html` y no al juego: no funcionan. Arreglo: URLs a `./juego/Reto-Saber.html?ir=...`,
  cambiar Simulacro por Liga, agregar Lección de hoy (abre la lección sugerida) y atender
  `ir=liga` e `ir=leccion` en el juego. Hecho cuando un E2E abre cada URL con sesión y llega a
  la pantalla correcta, y otro comprueba que las URLs del manifiesto no caen en la landing.
- [ ] **Número sobre el ícono (Claude):** con la Badging API (`navigator.setAppBadge`), mostrar
  un 1 si hoy no se ha hecho ninguna lección y borrarlo al terminar la primera; también desde
  el service worker al llegar un aviso de racha. Sin efecto en navegadores que no la tienen.
  Hecho cuando una prueba unitaria cubre la regla (pendiente/no pendiente) y un E2E simula
  la API y comprueba que se llama y se borra.
- [ ] **Copilot:** `TAREAS.md` y `DECISIONES.md` al día (C2) con las decisiones del 2 de
  diciembre (CSP obligatoria, simulacro a medida también en celular, sin correo en el juego,
  3 recordatorios al día).

### Dueña
- [ ] Aplicar M9 cuando esté revisada (backup antes).
- [ ] Elegir a los dos docentes revisores.

---

## Semana 3 · lunes 14 a domingo 20 de diciembre

### Decisiones del piloto (dueña; Claude prepara el borrador)
- [ ] **P03/P04:** quién prueba primero (recomendado: un grupo pequeño de Saber 11), cuántas
  personas y durante cuánto tiempo.
- [ ] **P05:** protocolo de la beta: invitación, consentimiento del acudiente para menores,
  qué datos se guardan y cuándo se borran (la purga de 180 días ya corre a diario).
- [ ] **Tres señales a medir** (de `IDEAS.md`): regreso al día siguiente, preguntas por sesión y
  preguntas que nadie entiende. Definir cómo se miden sin datos personales.

### Preparación (Claude, Copilot y Mistral)
- [ ] **Claude:** borrador de consentimiento y de la nota de privacidad para acudientes en
  `docs/`, en lenguaje sencillo, para revisión de la dueña (no es asesoría legal).
- [ ] **Copilot:** guía de una página para estudiantes ("cómo instalar la app en el celular,
  activar avisos y no perder la racha") y otra para docentes.
- [ ] **Mistral:** vista agregada de uso para la dueña (sin nombres ni correos): personas
  activas por día y respuestas por día, solo lectura para el rol desarrollador. Migración con
  `-- VERIFICACION` y prueba pgTAP.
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
