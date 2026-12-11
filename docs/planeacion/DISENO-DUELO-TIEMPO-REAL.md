# Duelo en tiempo real con un rival real (diseño)

Fecha: 11 de diciembre de 2026. Pedido de la dueña.

## Qué ya existe
- **Duelo en vivo por sala** (Supabase Realtime, canal `rs63:<codigo>`): uno crea la sala, comparte el
  código y el otro se une. 10 preguntas y marcador en vivo («Tú 1 · Rival 0»), que se actualiza
  solo en cada respuesta, sin refrescar la página.
- **Duelo contra un rival sugerido** (`rs41d`): el rival es una simulación con la precisión real de la
  persona. No es en tiempo real.

## Qué falta (lo que pidió la dueña)
Que al pulsar «Duelo» en un rival **real** de la lista, el rival reciba la invitación y entren a una
sala en vivo, con el marcador actualizándose solo.

## Diseño propuesto
1. Al pulsar «Duelo» contra un rival real, el juego crea una sala (`abrirSala`) y manda una invitación
   por un canal personal `rs63inv:<id del rival>` (broadcast de Realtime) con el código y el nombre.
2. Si el rival tiene el juego abierto, ve un aviso «X te reta a un duelo» con **Aceptar** y
   **Rechazar**. Al aceptar se une a la sala y empieza el duelo.
3. Si el rival no responde en 60 segundos, el reto caduca y el retador puede jugar contra el
   rival simulado.
4. Si el rival no está en línea, se le deja el reto pendiente y recibe un aviso push («X te reta»).
   Eso requiere una tabla `retos` (zona de Mistral: SQL y RLS) y una regla en `enviar-push`.

## Reparto
- **Mistral:** tabla `retos` con RLS (solo retador y retado), limpieza de retos vencidos y, si se
  quiere el aviso con la app cerrada, la regla de push. No se aplica nada sin la dueña.
- **Claude:** invitación por Realtime, aviso de aceptar o rechazar, caducidad y pruebas E2E con dos
  navegadores.

## Riesgos
- Dos jugadores con conexión inestable: si uno se cae, el otro debe poder terminar contra el rival
  simulado, sin perder monedas.
- Evitar acoso: solo se puede retar a rivales de la misma liga y se puede bloquear a quien reta de más.
