# Ideas de mejora para RETO 5ABER

Banco de ideas del 4 de diciembre de 2026, por área. Cada idea trae una etiqueta de esfuerzo
(**S** = días, **M** = una o dos semanas, **L** = un mes o más) y de valor (**+**, **++**, **+++**).
Las marcadas con ★ son las recomendadas para enero.

---

## 1. Juego y aprendizaje

| Idea | Esfuerzo | Valor |
|---|---|---|
| ★ **Repaso inteligente por error**: cada error vuelve a aparecer a los 1, 3, 7 y 21 días (repetición espaciada) con una pregunta gemela | M | +++ |
| ★ **Explicación paso a paso** en cada respuesta: "por qué la correcta es correcta" y "por qué tu opción engaña" | M | +++ |
| **Mapa de competencias**: tablero por competencia del Icfes (no solo por área) con color según dominio | M | ++ |
| **Modo examen real**: tiempo, número de preguntas y orden de sesiones iguales a la prueba, con hoja de respuestas | M | +++ |
| **Puntaje estimado** de 0 a 500 con intervalo ("entre 280 y 310"), nunca un número exacto ni una promesa | M | ++ |
| **Retos diarios de 5 minutos** para el bus o la fila | S | ++ |
| **Temporadas** de 8 semanas con tema (lectura crítica, inglés) y recompensas cosméticas | M | ++ |
| **Duelos por equipos** de un mismo curso contra otro curso | L | ++ |
| **Misiones de lectura**: textos largos por capítulos con preguntas en cada parada | M | ++ |
| **Banco de "preguntas trampa"**: las que más fallan todos, con estrategia para no caer | S | ++ |
| **Flashcards de fórmulas y vocabulario** generadas a partir de los errores | M | + |
| **Modo "explícaselo a un amigo"**: el estudiante escribe en una frase por qué eligió la respuesta | M | + |
| **Inglés con audio** por niveles A1–B1 y acentos variados | M | ++ |
| **Pre Saber (grado 9.º y 10.º)** con dificultad adaptada | L | ++ |
| **Rachas sin castigo**: un día libre por semana sin perder la racha (salud mental) | S | ++ |

## 2. Docentes, colegios y familias

| Idea | Esfuerzo | Valor |
|---|---|---|
| ★ **Panel del docente**: progreso del grupo por competencia, alumnos que necesitan apoyo, exportar a Excel | M | +++ |
| **Tareas con fecha** y recordatorio, con nota automática | M | ++ |
| **Código de clase**: el estudiante entra al grupo con un código de 6 letras, sin que el docente escriba correos | S | +++ |
| **Informe mensual para acudientes** por correo (con su autorización) | M | ++ |
| **Panel del acudiente** con tiempo de uso, avance y botón de borrar datos | M | ++ |
| **Informe para rectoría**: comparativo por grado y por competencia, listo para el comité académico | M | ++ |
| **Simulacro institucional** el mismo día para todo el colegio, con ranking interno opcional | L | ++ |
| **Banco propio del colegio**: el docente sube sus preguntas (con revisión) | L | + |

## 3. Interfaz (frontend)

| Idea | Esfuerzo | Valor |
|---|---|---|
| ★ **Rediseño de la portada y del inicio** (ver los bocetos) con un solo botón principal | M | +++ |
| ★ **Diseño de tableta**: dos columnas (camino a la izquierda, pregunta a la derecha) | M | ++ |
| **Modo oscuro automático** y tamaño de letra ajustable | S | ++ |
| **Modo lectura fácil** (letra amplia, más interlineado, sin animaciones) | S | ++ |
| **Lector de pantalla probado** en cada pantalla nueva (axe en el CI) | S | ++ |
| **Animaciones de logro** cortas y desactivables | S | + |
| **Atajos de teclado** en computador (1-4 para responder, Enter para seguir) — ya existen; mostrarlos | S | + |
| **Instalar la app** con una guía visual por celular (Android, iPhone) | S | ++ |
| **Modo sin datos**: descargar una semana de lecciones para zonas rurales | M | +++ |
| **Imágenes ligeras** (WebP/AVIF) y carga diferida para celulares de gama baja | S | ++ |
| **Dividir el HTML** (hoy más de 500 KB en un solo archivo) en módulos que se cargan cuando se usan | L | ++ |

## 4. Servidor y datos (backend)

| Idea | Esfuerzo | Valor |
|---|---|---|
| ★ **Puntos validados en el servidor** para la Liga y los duelos (no confiar en el navegador) | M | +++ |
| ★ **Alerta automática** cuando falla un envío de avisos o una tarea programada | S | ++ |
| **Tabla de respuestas** (pregunta, opción, tiempo) para medir qué preguntas están mal o son muy fáciles | M | +++ |
| **Cuentas por colegio** (organización, cupos, docentes, grupos) con RLS por colegio | L | +++ |
| **Pagos y planes en la base** (plan, vigencia, pagos, facturas) con webhooks de la pasarela | L | +++ |
| **Autorización del acudiente** (tabla de consentimientos con fecha, versión y constancia) | M | +++ |
| **Exportar mis datos** en JSON desde Perfil (derecho de acceso) | S | ++ |
| **Copia diaria a un almacenamiento externo** y prueba mensual de restauración | M | ++ |
| **Límites por IP y por cuenta** en las funciones (evitar abuso) | S | ++ |
| **Registro de auditoría** de acciones de docentes y administradores | M | ++ |
| **Entornos separados** (prueba y producción) en Supabase | M | ++ |

## 5. Software, calidad y equipo

| Idea | Esfuerzo | Valor |
|---|---|---|
| ★ **Batería completa en local antes de cada merge** mientras no haya minutos de GitHub (ya acordado) | S | ++ |
| **Pruebas visuales** (capturas comparadas) de las pantallas clave en celular y tableta | M | ++ |
| **Monitoreo de errores** del navegador (Sentry gratis o un registro propio) | S | ++ |
| **Medición de rendimiento** (Lighthouse) en cada versión | S | + |
| **Versión de escritorio** con actualizaciones automáticas (ya hay instaladores) | M | + |
| **Documentación para nuevos colaboradores** (cómo correr, probar y publicar) | S | + |

## 6. Contenido

| Idea | Esfuerzo | Valor |
|---|---|---|
| ★ **Revisión docente** de las 900 preguntas originales con la hoja de revisión | M | +++ |
| **Botón "reportar pregunta"** con motivo (respuesta mal, texto confuso, ofensivo) | S | +++ |
| **Etiquetas de competencia y nivel** verificadas en todo el banco | M | ++ |
| **Preguntas con gráficas y tablas** reales (datos del DANE con su licencia) | M | ++ |
| **Contextos colombianos diversos** (regiones, campo y ciudad) | M | ++ |

## 7. Crecimiento y comunidad

| Idea | Esfuerzo | Valor |
|---|---|---|
| **Programa de embajadores** en colegios (un estudiante por curso) | S | ++ |
| **Retos en redes sociales** con la pregunta del día | S | + |
| **Alianzas con alcaldías y secretarías de educación** para zonas rurales | L | +++ |
| **"Apadrina un estudiante"**: empresas pagan cupos como responsabilidad social | M | ++ |
| **Testimonios reales** (con autorización) en la landing | S | + |

## 8. Posibilidades a futuro

- Tutor con IA que explica con las palabras del estudiante, siempre con la explicación revisada
  por docentes como base y sin datos personales del menor.
- Reconocimiento de voz para practicar pronunciación en inglés.
- Versión para Latinoamérica (pruebas equivalentes de otros países), según la visión 2028.
- Certificados de práctica (no oficiales) para hojas de vida de bachilleres.
- Integración con plataformas de los colegios (Google Classroom, Moodle).
