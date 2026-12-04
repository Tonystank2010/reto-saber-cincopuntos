# Prompt: tareas pendientes de RETO 5ABER (al 4 de diciembre de 2026)

Copia el bloque de abajo completo en una sesión nueva de un agente (Claude Code, Mistral Vibe o
Copilot) abierta en este repositorio. Está escrito para que el agente avance solo con lo que puede
hacer sin la dueña, y deje listo lo que depende de ella.

Al final están las tareas que **solo puede hacer la dueña**. El agente no debe intentarlas.

---

```text
Trabajas en el repositorio Tonystank2010/reto-saber-cincopuntos (RETO 5ABER, app para practicar
las pruebas Saber). Responde y documenta en español. Lee primero AGENTS.md,
docs/planeacion/PLAN-ACCION-AGENTES.md y docs/planeacion/REVISION-PREVIA-BANCO.md.

REGLAS (no negociables)
1. Nunca ejecutes SQL ni migraciones en Supabase de producción, ni despliegues funciones.
   Las migraciones se escriben en supabase/migrations con un bloque "-- VERIFICACION" y una prueba
   pgTAP, y la dueña las aplica.
2. Nada de secretos, tokens ni correos personales en archivos, commits o PR.
3. Autor de los commits: Tonystank2010 <200130703+Tonystank2010@users.noreply.github.com>.
4. Nunca reescribas historia: nada de force-push, rebase, amend ni borrar ramas. Para traer
   cambios de main usa git merge.
5. Una rama por bloque de tareas, un commit por tarea y un PR en borrador por rama. Nunca empujes
   a main.
6. Antes de cada PR corre la batería completa y pega el resultado en la descripción:
   node tests/v21-unicidad.cjs; node tests/claves-banco.cjs; node tests/v63-bloques.cjs; node tests/github-pages-paths.cjs;
   node tools/contraste.cjs; node tests/seguridad.cjs; npm run test:unit;
   node tools/generar-demo.cjs --check; npm run build.
   GitHub Actions no corre hasta el 1 de enero por facturación: la batería local es la prueba.
7. Si cambias public/juego/Reto-Saber.html o public/juego/banco-rs68.js corre
   node tools/sincronizar-copias.cjs (copia el juego y el banco a demo-html/ y desktop/app/) y sube
   const V en public/sw.js.
8. Al cambiar una clave de respuesta o reordenar opciones, nunca toques preguntas que aparezcan
   en docs/planeacion/HOJA-REVISION-BANCO.md. Esa hoja está en manos de los docentes.
9. Si una tarea es ambigua, sáltala y anota la duda en el PR. No preguntes.

TAREAS (en este orden de prioridad)

T1. Detector de claves del banco [rama feat/test-claves-banco]
    Crea tests/claves-banco.cjs, que falle cuando en public/juego/banco-rs68.js:
    - una pregunta no tiene exactamente las opciones A, B, C y D, o la respuesta no es una de ellas;
    - la opción marcada como correcta se describe como error en su propio texto ("porque se sumó",
      "porque se usó", "sin base", "en exceso"...);
    - dos opciones tienen el mismo texto;
    - alguna letra es la respuesta correcta en más del 35 % de las preguntas de un examen.
    Súmalo a la batería (package.json o el script que la corre) y documenta en
    docs/planeacion/PLAN-ACCION-AGENTES.md que todo lote de preguntas nuevo debe pasarlo.
    Hecho cuando: pasa con el banco actual y falla si a mano cambias una clave para probarlo.

T2. Explicaciones propias en los distractores [rama feat/banco-explicaciones, un commit por área]
    El anexo B de docs/planeacion/REVISION-PREVIA-BANCO.md lista 494 preguntas cuyos tres
    distractores comparten una explicación genérica. Para cada una, escribe en "why" una
    explicación propia de 1 o 2 líneas: por qué esa opción es incorrecta o qué error lleva a
    elegirla. La opción correcta conserva su texto. No cambies enunciados, opciones ni claves.
    Hecho cuando: ninguna pregunta del banco tiene dos "why" idénticos (compruébalo con un script)
    y la batería pasa.
    *Hecho:* fusionado en commits anteriores (279dfc5…b4a08dd); comprobado el 4-dic: 0 preguntas
    con explicaciones repetidas.

T3. Quitar la pista de longitud [rama feat/banco-longitud]
    El anexo C lista 244 preguntas donde la respuesta correcta es mucho más larga que las demás.
    Alarga los distractores con contenido plausible (o acorta la correcta sin perder exactitud)
    para que ninguna opción mida más de 1,5 veces la más corta de las otras. No toques las
    preguntas de la hoja de revisión.
    Hecho cuando: la opción correcta es la más larga en menos del 35 % del banco.
    *Hecho (4-dic, Claude):* distractores alargados en 248 preguntas (solo su texto; claves y
    huellas intactas, ninguna de la hoja de revisión). La correcta es la más larga en el 30,1 %
    y `tests/claves-banco.cjs` ya falla si vuelve a llegar al 35 %.

T4. Variar los enunciados repetidos de Saber 11 [misma rama que T3]
    Anexo D: 41 grupos de Saber 11 comparten el mismo enunciado. Añade a cada pregunta un
    contexto corto distinto (una situación, un dato o un fragmento) para que ningún enunciado se
    repita. Hecho cuando: no hay dos enunciados idénticos en el banco curado.
    *Hecho:* commit 2296d45 y pulido en 331d4a0; comprobado el 4-dic: 0 enunciados repetidos.

T5. Catálogo de exámenes coherente [rama fix/catalogo-examenes]
    En public/juego/banco-rs68.js, CAT.examenes todavía dice que Saber Pro y Saber TyT tienen
    "Contenido de práctica aún no incluido" y disponible:false. El juego lo corrige al cargar
    (Reto-Saber.html, línea ~682: agrega las áreas y pone disponible=true), así que el usuario no
    lo ve, pero el dato de origen confunde. Actualiza CAT en el banco para que refleje el
    contenido real y verifica que el parche en tiempo de ejecución no duplique áreas. Hecho cuando
    CAT dice la verdad, la batería pasa y la E2E de elegir examen sigue verde.
    *Hecho (4-dic, Claude):* CAT trae las 5 áreas de Pro y TyT y los tres exámenes disponibles; el
    parche del juego solo agrega áreas si faltan (vigilado en v63-bloques). E2E completa en verde.

T6. Vista agregada de uso para la dueña [rama feat/vista-uso, solo Mistral]
    Migración nueva en supabase/migrations con una vista o función de solo lectura que devuelva,
    por día, el número de personas activas y el de respuestas. Sin nombres, correos ni ids.
    Solo puede ejecutarla el rol desarrollador (sigue el patrón de rs_tope_desarrollador) y anon
    no puede ejecutarla. No es SECURITY DEFINER expuesto y usa (select auth.uid()) en las
    políticas. Incluye un bloque "-- VERIFICACION" y una prueba pgTAP en supabase/tests/.
    NO la apliques.

T7. E2E de la frecuencia de avisos [rama test/e2e-frecuencia-avisos]
    Prueba Playwright: en Perfil se elige "Solo si mi racha está en peligro", se recarga la página
    y la opción sigue elegida. Usa el servidor y los mocks de tests/e2e existentes.
    *Hecho (4-dic, Claude):* tests/e2e/frecuencia-avisos.spec.js.

T8. Hoja de revisión lista para los docentes [rama docs/hoja-docentes]
    Genera docs/piloto/revision/HOJA-SABER-11.md, HOJA-SABER-PRO.md y HOJA-SABER-TYT.md a partir
    de docs/planeacion/HOJA-REVISION-BANCO.md, una por examen. Cada hoja lleva una tabla de
    marcas (Correcta / Ambigua / Error / Comentario) y NO muestra la clave: la clave va en un
    anexo aparte, solo para la dueña.
    *Hecho (4-dic, Claude):* `tools/hojas-docentes.cjs` genera las tres hojas y `ANEXO-CLAVES.md`
    en docs/piloto/revision/ con los IDs de la hoja maestra y el texto actual del banco;
    `--check` (en `npm test`) falla si las hojas quedan viejas.

T9. Pasada final de calidad antes del piloto [Claude, rama claude/*]
    Batería completa, E2E completa con Playwright, Lighthouse móvil de la portada y del juego
    (meta: 90 o más en rendimiento, accesibilidad y buenas prácticas) y una lista
    "listo / no listo" en docs/piloto/LISTO-PARA-PILOTO.md.
    *Hecho (4-dic, Claude):* batería y E2E (40/40) en verde; portada 100/100/100; juego con
    accesibilidad y buenas prácticas en 100 y rendimiento 84–86 (falta cargar el banco de forma
    asíncrona). Detalle y pendientes de la dueña en docs/piloto/LISTO-PARA-PILOTO.md.
    Después: pantalla inicial en el HTML; primera pintura 2,8 s → 1,4 s, rendimiento 86–91.

AL TERMINAR
- Comenta en el issue abierto con la etiqueta plan-diario qué tareas hiciste, los enlaces a los
  PR y las que saltaste con el motivo.
- No fusiones nada: la dueña revisa y fusiona.
```

---

## Solo la dueña (el agente no las hace)

| # | Tarea | Por qué solo ella | Dónde está la guía |
|---|---|---|---|
| D1 | Conseguir 2 docentes revisores y enviarles la hoja (P09) | Relación con personas | `docs/piloto/INVITACION-DOCENTES.md` |
| D2 | Decidir la fase y prioridad del piloto (P03/P04) y el protocolo de la beta (P05) | Decisión de negocio | `docs/planeacion/PROPUESTA-P03.md` |
| D3 | Configurar el correo de Supabase (SMTP con Resend) y activar "Confirm email" | Requiere cuentas y claves | `supabase/plantillas-correo/README.md` |
| D4 | *Leaked password protection* solo está en el plan Pro: mientras el proyecto siga en el gratuito, poner longitud mínima 8+ y exigir letras y números (H2) | Panel de Supabase | Authentication > Sign In / Providers > Email |
| D5 | Probar una restauración del backup (H3) | Acceso a producción | `supabase/BACKUP.md` |
| D6 | Abrir una vista previa de Vercel, revisar la consola por violaciones de la política de seguridad del contenido (CSP) y decidir si se activa (M8) | Navegador con sesión de Vercel | `docs/planeacion/PLAN-ACCION-AGENTES.md`, M8 |
| D7 | Completar razón social, NIT y canales en los términos y pedir revisión jurídica | Datos legales | `public/legal/terminos.html`, `docs/piloto/CONSENTIMIENTO-ACUDIENTES.md` |
| D8 | Revisar los planes de cobro y la proyección con un contador | Decisión financiera | `PLANES-DE-COBRO.md`, `PROYECCION-GANANCIAS.md` |
| D9 | Elegir portada (A, B o C) y decidir sobre GitHub Pages | Decisión de marca | Bocetos compartidos |
| D10 | Aplicar en el SQL Editor las migraciones que Claude ya haya revisado (por ejemplo, la vista de uso de T6) | Producción | La descripción de cada PR |
| D11 | Agregar un medio de pago o esperar al 1 de enero para que vuelva GitHub Actions | Facturación | GitHub > Billing |
