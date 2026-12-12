# Reto 5aber · Cinco Puntos — Documento de presentación y registro del proyecto

Fecha de elaboración: 12 de diciembre de 2026.
Estado: **borrador para revisión**. Los campos entre `[corchetes]` los completa la titular. Este documento no es asesoría legal: antes de radicar nada, lo debe revisar un abogado de propiedad intelectual (o la asesoría de la universidad o de la cámara de comercio).

---

## Parte A. Análisis del texto recibido

El texto pegado (guía "Cómo proteger el producto", más tres listas de 10 nombres) es una guía general hecha por una IA. No lo verifiqué contra las páginas oficiales de la DNDA ni de la SIC. Abajo separo lo que parece correcto, lo que no encaja con este proyecto y lo que falta.

### A.1 Lo que sirve

| Punto del texto | Valoración |
|---|---|
| Proteger el **producto** (el juego) y no solo la empresa | Correcto. Son dos cosas distintas: la empresa es el titular; el juego es lo que se registra. |
| Registrar la obra en la **DNDA** (Dirección Nacional de Derecho de Autor) | Correcto y útil. El derecho de autor nace al crear la obra; el registro da prueba de fecha y de titularidad. Verificar costo vigente (el texto dice gratis). |
| Registrar la **marca** en la **SIC**, con vigencia de 10 años | Correcto en lo general. La marca sí protege el nombre y el logo. Las tasas se pagan por clase; verificar valores vigentes. |
| No entregar el banco completo; usar una muestra | Correcto, con una salvedad grave (ver A.3). |
| Acuerdo de confidencialidad (NDA) antes de mostrar el producto completo | Correcto. |
| Contrato de **licencia de uso**, no venta de la propiedad | Correcto. Es el modelo adecuado para colegios. |
| Aviso © en las piezas y archivos de diseño guardados con fecha | Correcto y barato. |

### A.2 Lo que no encaja con este proyecto

1. **El texto describe un juego de mesa** (tablero, fichas, cartas, caja, "recoger las tarjetas"). El producto real es **digital**: un juego web instalable (PWA) con lecciones, simulacros, duelos, ligas y avatares. Por eso:
   - El registro en la DNDA debe incluir el **software** (soporte lógico) y la **base de datos de preguntas**, no solo "reglamento y fotos del tablero".
   - En la SIC, además de la clase 41 (educación), conviene considerar la **clase 9** (software y aplicaciones descargables) y la **clase 42** (software como servicio). La **clase 28** (juegos de mesa) solo aplica si se fabrica una versión física.
2. **Los nombres propuestos tienen riesgos.**
   - "Saber Pro", "Saber 11", "Saber TyT" e "ICFES" son signos del Icfes. Un nombre como **"Reto Saber Pro"** (opción 4 de la primera lista) puede ser rechazado o generar un reclamo. Tampoco conviene "Saber 5" si se lee como "Saber 11 / Saber Pro".
   - Varios nombres son **descriptivos o genéricos** ("Saber Jugando", "La Prueba", "Laboratorio Saber", "Hipótesis", "Córtex", "Genoma 5") y son difíciles de registrar como marca. Los inventados o de fantasía ("Sinapsis 5", "Axón") se registran más fácil, pero necesitan búsqueda de antecedentes.
   - El nombre actual del proyecto es **"Reto 5aber · Cinco Puntos"**. Antes de cambiarlo hay que pedir una **búsqueda de antecedentes marcarios** en la SIC (fonética y gráfica), que es el paso que decide si un nombre es viable.
   - La afirmación del texto de que un nombre es "fácil de registrar" o "nadie lo tiene" **no está comprobada**.
3. **Autoría y titularidad.** El texto afirma que los autores son "Samuel y Sergio Ospina Taborda". El repositorio no trae esa información, y no la tomé como cierta. La titular debe confirmar por escrito: quiénes son los autores, quién es el titular de los derechos y si hay un acuerdo de cesión o de creación por encargo.
4. **Contenido hecho con ayuda de IA.** El código, las preguntas y los textos del proyecto se produjeron con varios agentes de IA, bajo dirección humana. En el derecho de autor colombiano el autor es una persona natural. Lo generado sin aporte creativo humano puede quedar sin protección. Lo que sí es protegible es el **aporte humano**: diseño del juego, selección, edición, revisión, estructura y decisiones. Hay que **documentarlo** (ver Parte B, sección 9).
5. **Cifras.** El texto habla de "200 o 300 preguntas". El juego tiene hoy **1.590 preguntas** en el banco principal y **1.090** en el banco original (ver Parte B).
6. **Datos de menores.** El texto no menciona el tratamiento de datos personales. Como el juego lo usan menores de edad, aplica la Ley 1581 de 2012 (hábeas data) y su decreto reglamentario. Ya existe una auditoría interna: `docs/legal/AUDITORIA-HABEAS-DATA.md`.

### A.3 Contradicción con la práctica actual (importante)

El texto aconseja "no regalen el banco completo" y mantener una versión demo con 30 preguntas. **Hoy el banco completo se descarga con el juego**: `banco-rs68.js` (≈ 1,85 MB) y `banco-original.js` son archivos públicos que cualquier visitante puede bajar y copiar. Para proteger de verdad las preguntas hay dos caminos:

- **Técnico:** servir las preguntas desde el servidor (Supabase) solo a cuentas con llave de acceso, y dejar en la demo solo una muestra. Es un cambio de diseño que toca la base de datos (zona de Mistral) y necesita decisión de la dueña.
- **Contractual y de registro:** registrar el banco igualmente en la DNDA (con una muestra de 20 preguntas) y poner términos de uso que prohíban copiarlo.

### A.4 Faltan en el texto

- Registro específico del **software** y de la **base de datos** en la DNDA.
- **Cesiones o contratos** con quienes contribuyeron (docentes revisores, diseñadores, otros agentes humanos).
- Aviso de **uso de signos del Icfes**: el juego debe decir siempre que es práctica y no un resultado oficial (ya está en los términos del juego).
- **Dominio y redes**: reservar el nombre definitivo en dominio, Instagram y TikTok. (El dominio no se ha comprado; es decisión de la dueña.)
- **Política de datos y términos** firmados por el titular antes de crecer.

### A.5 Los 30 nombres: lectura rápida

- **Los más viables como marca (de fantasía, poco descriptivos):** Sinapsis 5, Axón, Brillante 5, La Rompe 5, Full Mente, Wau Saber. Todos requieren antecedentes.
- **Los más arriesgados:** cualquiera que lleve "Saber Pro", "Saber 11" o "ICFES"; los genéricos ("La Prueba", "Hipótesis", "Genoma 5").
- **Los que se conectan con el nombre actual:** "Desafío 5", "Saber 5", "Puntos Saber", "Mente 5". Mantienen el "5" de Cinco Puntos.
- **Decisión (12 de diciembre):** el nombre del juego es **Reto 5aber**. Se mantiene el riesgo señalado en A.2: contiene «5aber», muy cercano a «Saber» (signo del Icfes), así que la búsqueda de antecedentes y la opinión del abogado siguen siendo necesarias antes de radicar. Los 30 nombres de la guía quedan como alternativas por si la SIC lo objeta.

---

## Parte B. Memoria descriptiva del proyecto (para presentar y registrar)

### 1. Identificación

| Campo | Dato |
|---|---|
| Nombre actual del producto | **Reto 5aber** (nombre definitivo, decidido por la titular el 12 de diciembre de 2026; empresa: Cinco Puntos) |
| Tipo de obra | Programa de computador (juego educativo web/PWA), base de datos de preguntas y contenidos audiovisuales y gráficos |
| Titular de los derechos | `[nombre completo y documento de la titular o de la empresa Cinco Puntos]` |
| Autores | `[nombres de las personas naturales que crearon la obra]` |
| Fecha de creación | Primer registro de desarrollo: 23 de noviembre de 2026. Versión actual: v132 (12 de diciembre de 2026) |
| País de creación | Colombia |
| Estado | En desarrollo, beta con pruebas; sin venta al público |

### 2. Descripción y propósito

Reto 5aber es un juego de práctica para estudiantes que se preparan para las pruebas **Saber 11**, **Saber Pro** y **Saber TyT**. Convierte el estudio en sesiones cortas de preguntas de opción múltiple con explicación, progreso, recompensas y competencia amistosa. No es un producto oficial del Icfes ni reproduce sus preguntas.

Problema que atiende: la práctica para estas pruebas suele ser aburrida, costosa o poco accesible, sobre todo fuera de las ciudades grandes y en celulares con poca señal.

### 3. Público

- Estudiantes de 9.º a 11.º (Saber 11).
- Estudiantes universitarios (Saber Pro) y técnicos y tecnólogos (TyT).
- Docentes y colegios, como usuarios que la dueña autoriza mediante llaves de acceso.
- Acudientes de menores de edad.

### 4. Funciones principales

- **Camino de lecciones** por examen, con estrellas por aciertos y tiempo.
- **Simulacros** con historial y puntaje estimado.
- **Duelos y ligas** entre jugadores, con avatares personalizables.
- **Misiones diarias, insignias y vidas**; tienda con artículos y accesorios de avatar.
- **Cuentos** repartidos por el camino, para variar el ritmo.
- **Cuentas con llave de acceso** (el registro lo concede la titular) y verificación de acudientes para menores.
- **Funciona en celular, se instala como aplicación (PWA)** y tiene respaldo sin conexión.
- **Accesibilidad:** ver `docs/ACCESIBILIDAD.md`.

### 5. Contenido: banco de preguntas

| Banco | Preguntas | Notas |
|---|---|---|
| Banco principal (`banco-rs68.js`) | 1.590 | 585 Saber 11, 500 Saber Pro, 505 TyT. Cada pregunta trae competencia, explicación y por qué falla cada opción. |
| Banco original "5puntos" (`banco-original.js`) | 1.090 | 900 generadas con el constructor propio del proyecto y 190 de Saber 11 incorporadas el 12 de diciembre. |

Control de originalidad: el constructor compara cada pregunta con el material oficial y reporta una similitud máxima de **0,00**. Todas las preguntas son redactadas para el proyecto; no se copian ni se venden preguntas del Icfes.

Pendiente: revisión por docentes de los 190 lotes más recientes.

### 6. Arquitectura técnica (resumen)

- Juego en un solo archivo HTML (`public/juego/Reto-Saber.html`) con service worker y manifiesto PWA.
- Nube: **Supabase** (autenticación, progreso, ligas, políticas de seguridad por fila).
- Publicación: **Vercel**. Repositorio con control de versiones (686 confirmaciones al 12 de diciembre).
- Pruebas automáticas: `npm test` y 94 pruebas de extremo a extremo (Playwright), todas en verde.
- Detalle: `docs/ARQUITECTURA.md`.

### 7. Originalidad y diferenciación

- Preguntas y explicaciones originales, por competencia, con retroalimentación por opción.
- Experiencia pensada para señal lenta y celulares de gama baja (primera pintura en ≈ 190 ms con CPU 6 veces más lenta).
- Modelo de acceso por llaves, con docentes y acudientes.
- Sin emojis en la interfaz, con iconografía propia.

### 8. Protección de datos

- Datos mínimos; sin datos personales en el repositorio.
- Menores: autorización del acudiente.
- Auditoría de hábeas data: `docs/legal/AUDITORIA-HABEAS-DATA.md` (pendiente de revisión legal).

### 9. Aporte humano y proceso de creación (para la DNDA)

Documentar y conservar:

- Quién definió el concepto, las reglas, los niveles y la selección de contenidos.
- Quién revisó y corrigió las preguntas (por ejemplo, se corrigieron a mano 4 claves erróneas y varios textos en lotes de agentes).
- Historial de versiones con fechas (el repositorio prueba la cronología).
- Los agentes de IA se usaron como herramientas de apoyo, con decisiones finales humanas (`docs/planeacion/DECISIONES.md`).

### 10. Qué se pide registrar

| Qué | Dónde | Observación |
|---|---|---|
| Programa de computador (código y ejecutable) | DNDA | Depositar código fuente abreviado según las reglas de la DNDA |
| Base de datos de preguntas | DNDA | Con una muestra, no el banco completo |
| Obra gráfica y audiovisual (logo, avatares, pantallas) | DNDA | Con capturas de pantalla |
| Nombre y logo como marca | SIC | Clases 9, 41 y 42 (28 si hay versión física). Con búsqueda de antecedentes previa |

### 11. Anexos a reunir (no se incluyen en este documento)

1. Capturas de pantalla del juego (inicio, lección, simulacro, liga, perfil).
2. Muestra de 20 preguntas con explicaciones.
3. Código fuente (extracto exigido por la DNDA).
4. Logo y archivos de diseño originales, con fecha.
5. Cédula y datos de la titular y de los autores.
6. Contratos o cesiones, si los hay.
7. Reglamento del juego (reglas de puntos, vidas, ligas y duelos), que puede salir de la sección 4.

### 12. Hoja de ruta de protección (orden sugerido)

1. Confirmar autores y titular por escrito. **(titular)**
2. Pedir la **búsqueda de antecedentes marcarios** del nombre «Reto 5aber» en la SIC (el nombre ya está decidido; la búsqueda dice si es viable, por su cercanía con «Saber»). **(titular)**
3. Poner el aviso © y los términos de uso en el juego. **(yo, cuando la titular dicte el texto exacto)**
4. Decidir si el banco completo se protege con el servidor (A.3). **(titular y Mistral)**
5. Radicar en la DNDA: software, base de datos y obra gráfica. **(titular)**
6. Radicar la marca en la SIC, cuando el nombre esté definido. **(titular)**
7. NDA y contrato de licencia para colegios y patrocinadores. **(abogado)**

### 13. Advertencias

- Este documento no sustituye a un abogado. Las tasas, requisitos y clases deben comprobarse en las páginas oficiales de la DNDA y la SIC antes de radicar.
- No se incluyen en este documento datos personales de usuarios, claves ni hojas de docentes.
- Los pagos con tarjeta no están activos y no forman parte de esta presentación.

---

## Parte C. Revisión del PDF «Banco original de preguntas» (versión 2.0, 2 de diciembre de 2026)

Archivo: `contenido/banco-original/Banco-original-preguntas-Saber.pdf` (158 páginas).

### C.1 Lo que ya resuelve

| Pendiente del dossier | Qué dice el PDF |
|---|---|
| Titular | **5PUNTOS SAS** (portada y pie de cada página) |
| Autores | **Samuel y Sergio** (solo nombres de pila; faltan nombres completos y cédulas) |
| Aviso © | «© 2026 5PUNTOS SAS. Autores: Samuel y Sergio. Obra original. Prohibida su reproducción sin autorización del titular.» |
| Declaración de originalidad | Incluida, con la verificación automática contra 153 documentos del Icfes (0 coincidencias de 8 palabras; similitud máxima por pregunta 0,18) |
| Contenido | 840 preguntas (Saber 11, TyT y Pro) con clave y explicación, más 20 consignas de escritura con rúbrica |

### C.2 Lo que falta o hay que corregir antes de usarlo para registrar

1. **Está desactualizado.** Tiene 840 preguntas, del 2 de diciembre. El banco original del juego tiene hoy 1.090 (900 + 190 de Saber 11 de Freebuff) y el banco principal tiene 1.590. Hay que regenerarlo (`node contenido/banco-original/construir.cjs`, sin `--sin-pdf`) y confirmar la cifra que se declara.
2. **Es el banco completo con claves y explicaciones.** No debe subirse entero a la DNDA ni enviarse por WhatsApp. Para el registro basta una muestra de 20 preguntas con su clave, más la descripción de la base de datos. El PDF completo queda como copia interna.
3. **Las dos últimas páginas (157 y 158) traen ideas de negocio y comandos para IA** («Hábito diario», «Alianzas con colegios», con instrucciones tipo «Eres especialista en…»). No pertenecen a una obra que se registra: hay que quitarlas del PDF de registro.
4. **Autores sin identificar.** Hay que poner nombres completos y números de documento de Samuel y Sergio, y firmar la **cesión de derechos patrimoniales** a 5PUNTOS SAS (o el contrato de obra por encargo). Sin eso, la titularidad de la SAS no queda probada.
5. **Contenido hecho con ayuda de IA.** El PDF dice que las preguntas «fueron redactadas para el proyecto», pero no explica el proceso. Hay que añadir una nota de proceso: quién dirigió, quién revisó y corrigió (ver Parte B, sección 9).
6. **Faltan los 190 lotes de Freebuff y sus revisiones docentes.** Hay que decidir si esas preguntas se incluyen en el registro (sí, si se registran como parte del banco) y dejar constancia de que la revisión docente está pendiente.
7. **El PDF solo cubre el banco.** Para registrar el juego faltan los anexos de la Parte B, sección 11: capturas de pantalla, reglamento del juego, extracto del código y logo.
8. **Ya existe un documento de verificación (`auditoria-resumen.json`).** Conviene conservar la fecha de la auditoría y repetirla sobre las preguntas nuevas con `tools/validar-lote.cjs` (que compara contra los bancos, no contra el Icfes).
9. **El PDF está en el repositorio.** Mientras el repositorio sea privado no hay problema; si algún día se hace público, ese archivo regala todas las claves.

### C.3 Qué no dice el PDF y la dueña debe confirmar

- NIT, domicilio y representante legal de 5PUNTOS SAS.
- Si 5PUNTOS SAS ya es la **titular** del nombre del juego (marca) o solo de la empresa; la marca del producto se registra aparte en la SIC.
