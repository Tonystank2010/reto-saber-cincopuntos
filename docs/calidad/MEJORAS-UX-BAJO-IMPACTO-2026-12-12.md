# Mejoras UX de bajo impacto — 12 de diciembre de 2026

Agente: Grok  
Pedido: aplicar todas las mejoras sugeridas **excepto** la de pantalla en blanco (ya arreglada).

Estas propuestas no requieren reestructurar el juego. Se pueden hacer con cambios pequeños de texto, CSS o mensajes en `public/juego/Reto-Saber.html`.

## 1. Aviso claro cuando no se puede guardar el progreso

**Problema:** Si `localStorage` está lleno o bloqueado, el progreso no se guarda y el usuario no siempre se entera.

**Sugerencia:**  
En el lugar donde se intenta guardar (búsqueda de `localStorage.setItem` o función de guardado), capturar el error y mostrar un mensaje no bloqueante:

```js
try {
  localStorage.setItem(...);
} catch (e) {
  // mostrar aviso breve
  mostrarAviso('No se pudo guardar el progreso en este dispositivo. Puedes seguir jugando.');
}
```

Ubicación aproximada: función de guardado de usuario o progreso.

## 2. Aclarar el contador de vidas fuera del modo reto

**Problema:** El contador de vidas se ve incluso cuando no aplica (fuera del modo reto). Con 0 vidas se puede seguir jugando y confunde.

**Sugerencia:**  
- Mostrar el contador de vidas solo cuando `u.reto` está activo.  
- O añadir un texto pequeño debajo: “Las vidas solo aplican en modo reto”.

Ubicación: tarjeta o barra donde se muestran las vidas (búsqueda de texto “vidas” o variable de vidas).

## 3. Mensaje de progreso al cargar el banco

**Problema:** La pantalla muestra “Preparando tus preguntas…” y en móviles modestos puede tardar.

**Sugerencia:**  
Cambiar o complementar el texto a:

> Preparando tus preguntas…  
> Esto puede tardar unos segundos la primera vez.

O mostrar un porcentaje si es fácil de calcular.

Ubicación: texto de carga inicial (búsqueda de “Preparando tus preguntas”).

## 4. Accesibilidad rápida en Comprar monedas y Mi plan

**Problema:** Posibles fallos de contraste, foco visible y etiquetas (ya listados en G3).

**Sugerencia:**  
- Asegurar que los botones principales tengan `outline` o estilo de foco visible.  
- Verificar contraste de precios y botones “Comprar”.  
- Añadir `aria-label` si el botón es solo icono.  
- Enlazar o mostrar un texto de ayuda corto (usar contenido de `docs/GUIA-AYUDA-LLAVE-Y-FAQ-G4.md` si aplica).

Ubicación: tarjetas de “Comprar monedas” y “Mi plan” en el Perfil.

## 5. Aviso de lección interrumpida más visible

**Problema:** Al recargar a mitad de una lección se pierde el avance. Ya hay algo de aviso; hacerlo más claro.

**Sugerencia:**  
Mensaje: “La lección se interrumpió. Puedes empezarla de nuevo desde el camino.”

Ubicación: al detectar que se interrumpió una lección (búsqueda de lógica de recarga o estado de lección activa).

## 6. Nota en Matemáticas y Ciencias Naturales

**Problema:** Esas áreas son solo texto; no hay gráficas ni tablas.

**Sugerencia:**  
Añadir un texto pequeño al inicio de la pregunta o en la pantalla de la lección cuando el área es Matemáticas o Ciencias:

> Esta pregunta es solo de texto. Lee con calma.

Ubicación: renderizado de la pregunta según el área.

## 7. Texto sobre los puntos de la liga

**Problema:** El XP local se puede manipular desde la consola, pero la liga usa puntos del servidor. Puede generar desconfianza.

**Sugerencia:**  
En el Perfil o en la pantalla de la liga, añadir un texto corto:

> Los puntos de la liga se validan en el servidor. El XP que ves aquí es solo para ti.

Ubicación: tarjeta de liga o sección de puntos en el Perfil.

---

**Notas para Claude**  
- Todas son cambios de texto, CSS o mensajes pequeños.  
- No tocar lógica de negocio ni base de datos.  
- Probar en móvil y con teclado.  
- La pantalla en blanco ya está arreglada; no tocar ese arreglo.

Listo para que Claude integre en el juego.
