# Autorización del acudiente y nota de privacidad (borrador)

> **Borrador para revisión de la dueña.** No es asesoría legal: antes del piloto debe leerlo una
> persona con conocimiento jurídico. Se basa en la política de privacidad publicada
> (`public/legal/privacidad.html`, Ley 1581 de 2012 y Decreto 1377 de 2013). Los campos entre
> corchetes `[ ]` los completa la dueña.

---

## Parte 1. Nota de privacidad para acudientes (para entregar o leer en voz alta)

**Reto 5aber** es una app de práctica para las pruebas Saber. No es del Icfes ni oficial.
Durante el piloto, [nombre del colegio o grupo] la usará entre el [fecha de inicio] y el
[fecha de fin].

**Qué datos se guardan del estudiante**
- Un nombre de usuario (puede ser un apodo).
- Un correo para entrar a la cuenta.
- El grado, si se escribe (es opcional).
- Su avance en la app: puntos, racha, lecciones, preguntas que falló y duelos con compañeros.
- Si el estudiante activa los avisos, la dirección técnica para enviarle esos avisos al celular.

**Qué no se guarda:** documento de identidad, dirección, teléfono, fecha de nacimiento, fotos,
ubicación ni datos de salud o similares.

**Quién lo ve**
- El estudiante ve todo lo suyo.
- El docente de su grado ve el nombre de usuario, el grado y el avance. **Nunca ve el correo.**
- En la liga semanal, otros estudiantes ven solo el nombre de usuario y los puntos de la semana.
- La administradora del proyecto puede ver los datos para dar soporte.

**Para qué se usa:** guardar el avance entre dispositivos, mostrarle al estudiante en qué mejorar,
permitir que el docente acompañe y, solo si el estudiante los activa, enviar avisos de la app
(racha en peligro, tarea nueva). **No hay publicidad. Los datos no se venden ni se ceden.**

**Dónde se guardan:** en Supabase (base de datos) y Vercel (la página web), servicios que pueden
estar fuera de Colombia.

**Cuánto tiempo:** mientras la cuenta exista. Los duelos terminados se borran a los 30 días y el
registro interno de acciones de administración a los 6 meses, de forma automática. Al terminar el
piloto, [la dueña decide: se borran todas las cuentas del piloto / se conservan si el acudiente lo
autoriza].

**Sus derechos:** conocer, actualizar, corregir y pedir que se borren los datos, y retirar esta
autorización cuando quiera. Para borrar todo, el estudiante puede usar el botón **«Borrar mis datos
de la nube»** en Ajustes, o el acudiente puede escribir a **[correo atendido por una persona]**.
Respuesta en máximo 15 días hábiles.

---

## Parte 2. Autorización (para firmar)

Yo, ______________________________, identificado(a) con ______ número ________________,
acudiente de ______________________________ (nombre del estudiante), de grado ______,

- [ ] Leí la nota de privacidad de Reto 5aber y entendí qué datos se guardan y para qué.
- [ ] **Autorizo** que el estudiante cree una cuenta en Reto 5aber y participe en el piloto de
  [fechas], con el tratamiento de datos descrito.
- [ ] Sé que puedo retirar esta autorización y pedir que se borren los datos cuando quiera,
  escribiendo a [correo] o con el botón «Borrar mis datos de la nube».
- [ ] (Opcional) Autorizo que el estudiante responda una encuesta corta y anónima al final del
  piloto.

Firma del acudiente: ______________________ Fecha: ____ / ____ / ______

Asentimiento del estudiante (lo escribe el estudiante): «Quiero participar y sé que puedo dejar de
hacerlo cuando quiera»: ______________________

---

## Notas para la dueña (no se entregan)

1. **Falta un correo de contacto atendido por una persona.** La política de privacidad dice que sin
   ese canal la plataforma no debe recibir datos de personas fuera del equipo de pruebas. Es
   requisito antes del piloto.
2. **Guardar las autorizaciones firmadas** (papel o foto) fuera del repositorio y fuera de la app,
   en un lugar con acceso restringido. Nunca subirlas a GitHub.
3. **Correos de los estudiantes:** se puede usar un correo creado para el piloto si el estudiante
   no quiere usar el suyo; la app no lo muestra al docente ni en la liga.
4. **Decidir qué pasa con las cuentas al final del piloto** (borrarlas o conservarlas con
   autorización) y completar la Parte 1.
5. La casilla de mayoría de edad o autorización del acudiente que ya pide el registro no reemplaza
   este documento para menores: es un recordatorio, no la prueba de la autorización.
