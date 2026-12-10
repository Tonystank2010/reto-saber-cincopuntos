# Ideas nuevas para Reto 5aber · 10 de diciembre de 2026

**Estado: propuestas, no decisiones.** Ninguna de estas ideas está en `IDEAS.md` ni en
`IDEAS-MEJORAS.md`; se revisó también lo que el juego ya hace (racha con protector, Liga, duelos,
repaso, simulacro, reporte de preguntas, audio de inglés, tutorial). Si la dueña aprueba alguna,
se registra en `DECISIONES.md` y pasa al plan diario.

> **Corrección (10 de diciembre, al construir la beta).** Tres ideas ya estaban en parte en el juego:
> la pregunta **«¿Qué tan seguro estás?»** (Seguro / Dudo / Adivino, con el aviso «Estabas seguro y
> fallaste»), la **cuenta regresiva** («Mi examen», con la fecha guardada) y el **diagnóstico inicial**
> («Examen de conocimientos básicos»). La beta las aprovecha en vez de duplicarlas: añade la lista
> «Mis dudas», el plan semanal según la fecha del examen y la «Prueba antes y después» para comparar.
>
> **Beta:** `public/juego/beta.html` (generada con `node tools/generar-beta.cjs`) y la página
> `public/landing-beta.html`. Diseño «noche azul» de los bocetos, sin mascota, sin nube y con datos
> aparte. La lista de ideas probadas y de las que necesitan servidor está dentro de la beta
> («Laboratorio de la beta» en el Camino).

Etiquetas: esfuerzo **S** (días), **M** (una o dos semanas), **L** (un mes o más); valor **+**,
**++**, **+++**. Zona: quién la haría según `PLAN-ACCION-AGENTES.md` (Claude = juego y
contenido, Mistral = base de datos, Copilot = pruebas y documentación, Dueña = decisión).

---

## Las cinco recomendadas

Elegidas porque cuestan poco, no necesitan datos personales nuevos y ayudan a lo que hoy frena
el avance (protección legal, piloto pequeño y calidad del banco).

### 1. "¿Por qué fallé?" — el error con nombre propio
Después de un error, el estudiante toca una de cuatro causas: *leí muy rápido*, *no sabía el
tema*, *me confundí en el cálculo* o *la otra opción me convenció*. El juego guarda el conteo
solo en el celular y en Perfil muestra "tu error más común esta semana" con un consejo concreto
(por ejemplo, para *leí muy rápido*: "subraya la pregunta antes de mirar las opciones").
- **Por qué:** el estudiante deja de ver los errores como mala suerte y aprende una estrategia.
  Para el piloto es una señal valiosa ("¿qué no entendieron?") sin pedir texto libre.
- **Esfuerzo / valor:** S / +++ · **Zona:** Claude (juego) y Copilot (E2E).
- **Hecho cuando:** el selector aparece tras un error, se puede saltar, el resumen sale en Perfil
  y una prueba E2E lo cubre.

### 2. "¿Qué tan seguro estás?" — medir la confianza
Antes de confirmar la respuesta, un toque opcional: *seguro* o *dudando*. Al final de la sesión:
"acertaste 3 dudando: repásalas, fue en parte suerte" y "fallaste 2 estando seguro: ahí hay un
concepto mal aprendido". Esas preguntas entran primero al repaso.
- **Por qué:** es la forma más barata de separar el acierto por suerte del conocimiento real, y
  mejora el repaso sin cambiar el banco.
- **Esfuerzo / valor:** S / ++ · **Zona:** Claude.

### 3. Cuenta regresiva a mi examen
En el registro (o en Perfil) el estudiante elige su prueba y la fecha aproximada según el
calendario que publica el Icfes. El inicio muestra "faltan 9 semanas" y reparte la meta semanal
por área según sus resultados. Sin fecha, todo sigue igual que hoy.
- **Por qué:** convierte la práctica suelta en un plan; da sentido a la racha y a los avisos.
- **Esfuerzo / valor:** S / ++ · **Zona:** Claude. No guarda datos nuevos en la nube.

### 4. Banco con marca de agua por cuenta
Cada cuenta recibe las preguntas con una variación invisible y única (espacios, comillas o el
orden de opciones equivalentes), registrada solo en el servidor. Si una hoja del banco aparece
publicada, se puede saber de qué cuenta salió.
- **Por qué:** la dueña decidió proteger primero la idea legalmente; esto suma una prueba técnica
  al registro ante la Dirección Nacional de Derecho de Autor (L1) y disuade copiar el banco.
- **Esfuerzo / valor:** M / +++ · **Zona:** Mistral (tabla y función), Claude (juego).
- **Ojo:** no reemplaza la asesoría de un abogado; es evidencia de apoyo.

### 5. El banco llega por partes, no completo
Hoy `banco-rs68.js` se descarga entero en el primer uso: cualquiera con el navegador puede copiar
todas las preguntas. Propuesta: el juego pide lotes pequeños por área y nivel a medida que se
necesitan (y guarda en caché lo ya visto para que funcione sin conexión).
- **Por qué:** protege el banco, que es el activo principal, y además el juego abre más rápido
  en celulares de gama baja.
- **Esfuerzo / valor:** M / +++ · **Zona:** Mistral (función de lectura por lotes con límite por
  cuenta), Claude (juego y service worker).

---

## Aprendizaje

| Idea | Esfuerzo | Valor |
|---|---|---|
| **Diagnóstico inicial de 12 preguntas** (dos por área y nivel) que arma el camino y dice por dónde empezar, en vez de empezar todos en el mismo punto | S | +++ |
| **"Toca la evidencia"** en Lectura Crítica: además de elegir la opción, el estudiante toca la frase del texto que la sostiene; la explicación resalta la frase correcta | M | +++ |
| **Cálculo mental sin calculadora**: rondas de 60 segundos de porcentajes, fracciones y proporciones, porque en Saber 11 no se permite calculadora | S | ++ |
| **Reloj de examen**: en el simulacro, aviso suave cuando una pregunta lleva el doble del tiempo promedio, con la opción "marcar y volver después" | S | ++ |
| **Escritura con lista de chequeo** para Comunicación Escrita de Saber Pro y TyT: el estudiante escribe un texto corto y se autoevalúa con la rúbrica (tesis, argumentos, conectores, cierre), sin corrección automática | M | ++ |
| **"Pregunta al revés"**: se muestra la respuesta correcta y el estudiante elige cuál de cuatro preguntas responde; entrena a leer con cuidado | S | + |

## Motivación sin exponer a menores

| Idea | Esfuerzo | Valor |
|---|---|---|
| **Meta del curso**: en lugar de una clasificación individual, el grupo suma respuestas hacia una meta común ("10.000 respuestas esta semana"); nadie ve el puntaje de otro | M | ++ |
| **Álbum de Colombia**: cada lección terminada destapa una lámina de regiones, especies y paisajes del país, con texto original. Recompensa cosmética, sin compras | M | ++ |
| **Racha de estudio con un amigo**: dos personas se comprometen y solo ven si el otro ya practicó hoy (sí o no), sin puntajes | M | + |

## Docentes y aula

| Idea | Esfuerzo | Valor |
|---|---|---|
| **Modo aula en vivo**: el docente proyecta una pregunta, los estudiantes responden desde el celular y se ve el porcentaje por opción (nunca nombres); después se abre la explicación | L | +++ |
| **"Lo que el grupo no entendió"**: resumen semanal anónimo para el docente con las 5 preguntas más falladas y la causa más marcada en "¿Por qué fallé?" | M | ++ |
| **Guía de clase de 10 minutos** por competencia, con una pregunta para discutir en voz alta. Solo después de cerrar la fase legal L1 a L3 | S | + |

## Datos y calidad del banco

| Idea | Esfuerzo | Valor |
|---|---|---|
| **Semáforo de preguntas**: con respuestas anónimas, calcular qué porcentaje acierta y si la aciertan más los que van mejor (discriminación). Las que todos fallan o que confunden a los buenos pasan a revisión docente automáticamente | M | +++ |
| **Prueba antes y después en el piloto**: el mismo diagnóstico corto al inicio y a las 4 semanas, para mostrar avance con evidencia (útil para colegios y secretarías) sin prometer puntajes | S | +++ |

## Alcance y canales

| Idea | Esfuerzo | Valor |
|---|---|---|
| **Pregunta del día por WhatsApp** para quien no instala la app: una pregunta y un enlace al juego. Requiere la API de WhatsApp Business (costo) y autorización del acudiente para menores | L | ++ |
| **Modo pantalla compartida** para salas de cómputo con pocos equipos: dos estudiantes en el mismo computador se turnan en las preguntas | S | + |

---

## Orden sugerido

1. Semana del 14 de diciembre (antes del piloto): ideas 1, 2 y 3 y el diagnóstico inicial. Son
   pequeñas, quedan en el celular y mejoran lo que el piloto va a medir.
2. Mientras avanza la fase legal: ideas 4 y 5, que protegen el banco.
3. Con el piloto en marcha: semáforo de preguntas y prueba antes y después.
4. Después del piloto, según lo que digan docentes y estudiantes: modo aula, meta del curso y
   álbum.

## Decisiones para la dueña

- ¿Cuáles de las cinco recomendadas se hacen antes del piloto del 15 de diciembre?
- ¿Se aprueba que el banco deje de descargarse completo (idea 5)? Cambia cómo funciona sin conexión
  la primera vez.
- ¿Se mide la confianza y la causa del error solo en el celular o también, de forma anónima, en la
  nube para el semáforo de preguntas?
