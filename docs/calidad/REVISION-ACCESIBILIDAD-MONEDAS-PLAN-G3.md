# Revisión G3 — Accesibilidad de “Comprar monedas” y “Mi plan”

Fecha: 11 de diciembre de 2026  
Agente: Grok  
Alcance: tarjetas de interfaz relacionadas con monedas y plan del usuario.

## Nota
La revisión se basa en el flujo general del juego (archivo HTML único publicado) y prácticas estándar de accesibilidad (WCAG 2.2). Una auditoría visual completa con lector de pantalla o axe requiere la UI desplegada. Los puntos listados son prioritarios y fáciles de verificar.

## Lista priorizada de posibles fallos

### Alta prioridad
1. **Contraste de texto y botones**  
   Verificar que el texto de los precios, botones “Comprar” y estados de plan cumplan contraste mínimo 4.5:1 (texto normal) o 3:1 (texto grande). Especialmente en fondos claros o degradados.

2. **Etiquetas accesibles en botones e inputs**  
   Los botones de compra y selección de plan deben tener texto visible o `aria-label` claro. Evitar solo iconos sin texto alternativo.

3. **Foco visible**  
   Asegurar que el foco del teclado sea claramente visible en las tarjetas, botones y opciones de plan (outline o similar, no eliminado por CSS).

4. **Roles y estructura**  
   Las tarjetas deben tener roles adecuados (`region`, `group` o encabezados) y el orden de tabulación debe ser lógico.

### Media prioridad
5. **Estados de carga y error**  
   Mensajes de “procesando pago”, error o éxito deben anunciarse a lectores de pantalla (`aria-live` o similar).

6. **Tamaño de área táctil**  
   Botones de compra y opciones de plan deben tener al menos 44×44 px en móvil.

7. **Idioma y texto claro**  
   Precios, beneficios del plan y textos de monedas en español sencillo. Evitar jerga técnica sin explicación.

### Baja prioridad / mejoras
8. **Reducción de movimiento**  
   Respetar `prefers-reduced-motion` en animaciones de las tarjetas o transiciones de compra.

9. **Zoom y reflow**  
   Las tarjetas no deben romper el diseño al hacer zoom al 200 % o en pantallas pequeñas.

10. **Ayuda contextual**  
    Enlazar o mostrar texto de ayuda cerca de “Comprar monedas” y “Mi plan” (ver G4).

## Recomendación
Claude puede verificar estos puntos en la UI actual de `public/juego/Reto-Saber.html` y priorizar los de alta importancia antes de la beta. Si se añade pasarela de pagos, revisar de nuevo el flujo completo.

No se modificó ningún archivo de código.
