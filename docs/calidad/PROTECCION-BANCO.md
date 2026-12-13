# Protección del banco de preguntas

> Decisión y plan, 13 de diciembre de 2026. Pedido de la dueña. No cambia código ni SQL.

## 1. Estado actual

- `public/juego/banco-rs68.js` tiene unas 2.100 preguntas y pesa cerca de 1,8 MB.
- `public/juego/banco-original.js` tiene unas 1.090 preguntas y pesa cerca de 1,1 MB.
- Los dos archivos son públicos: cualquiera los descarga con el navegador o con un comando.
  El juego los necesita para funcionar sin conexión.
- El registro ya exige una llave de acceso, pero eso no protege el banco: la llave abre la
  cuenta, no el archivo.

## 2. Qué significa protegerlo

Que el banco completo solo llegue a una cuenta con llave válida, y que un visitante sin
cuenta solo pueda ver una muestra corta (por ejemplo 30 preguntas). No significa cifrar el
archivo: si el navegador lo recibe, la persona puede guardarlo. La meta es que haga falta
una cuenta y que copiarlo sea incómodo, no imposible.

## 3. Caminos posibles

| Camino | Cómo funciona | Costo | Riesgo |
|---|---|---|---|
| A. Supabase Storage privado | Los dos archivos se guardan en un depósito privado. Al entrar, el juego pide un enlace firmado y baja el banco. | Medio | El juego deja de funcionar sin conexión la primera vez. Hay que tocar el arranque (unos 40 bloques suponen que `BANK` ya existe). |
| B. Función Edge que devuelve el banco | Una función `banco` valida la sesión y devuelve el JSON. El juego lo recibe al entrar. | Medio | Igual que A, más el límite de tamaño y tiempo de la función. |
| C. Solo protección legal | Se deja el banco público, se registra en la DNDA, se ponen términos que prohíban copiarlo y se entrega una muestra a los colegios. | Bajo | No impide la copia; solo da herramientas para reclamar. |

## 4. Decisión recomendada

**Ahora (antes del piloto): camino C, sin tocar el juego.** El piloto es con 15 estudiantes
conocidos y no hay competencia mirando. Copiar el banco no es el riesgo principal en esta
etapa. Lo urgente es registrar la obra y tener términos de uso.

**Antes de abrir al público: camino A.** Es el que menos código nuevo exige en Supabase
(Storage ya existe y tiene permisos por fila) y el que mejor se puede probar en local con
un depósito de prueba.

**No hacerlo todo a la vez.** Cambiar el arranque del juego justo antes de un piloto
arriesga la pantalla en blanco que ya costó trabajo. El plan del 12 de diciembre dice lo
mismo: la carga asíncrona del banco se deja para después del piloto.

## 5. Plan del camino A (para después del piloto)

1. Crear en Supabase un depósito privado `banco` con dos objetos: `rs68.js` y
   `original.js`. Sin política pública: solo el rol `authenticated` puede pedir enlaces.
2. Agregar una función `rs_banco_url(nombre)` que devuelva un enlace firmado de 10 minutos
   si la cuenta tiene sesión y llave usada. Probar en local con pgTAP y en un depósito de
   prueba.
3. Cambiar el juego: pedir el enlace al entrar, descargar los dos archivos y guardarlos en
   el service worker. Si no hay red ni copia guardada, mostrar un aviso claro.
4. Dejar en `public/juego/` una muestra de 30 preguntas para la portada y la demo.
5. Ajustar las pruebas: la E2E necesita un servidor que imite la función, o un modo de
   prueba con el banco local. Sin eso, toda la suite E2E se cae.
6. Medir el peso y el tiempo de arranque antes y después. Hoy el banco tarda 1,4 s en pintar;
   el cambio no puede empeorarlo.

## 6. Lo que falta decidir

- ¿Se acepta que la primera visita necesite internet y que el banco se guarde después?
  Hoy el juego promete funcionar sin conexión desde la primera vez.
- ¿La muestra pública es de 30 preguntas o de un área completa?
- ¿Quién implementa el cambio: Mistral (base de datos) o Claude (juego)?
- ¿Se hace antes o después del piloto? Este documento recomienda después.

## 7. Mientras tanto

- No publicar el banco completo en redes ni enviarlo por correo.
- Entregar a docentes y colegios solo las hojas de revisión de `docs/piloto/revision/`
  (sin claves).
- Radicar en la DNDA la base de datos con una muestra de 20 preguntas.
