# Captcha en el registro (Cloudflare Turnstile)

Estado: el codigo ya esta en el juego pero **apagado**. No cambia nada hasta que se haga lo de abajo.

## Por que Turnstile y no reCAPTCHA

Supabase solo valida de verdad el captcha con hCaptcha o Turnstile. Con reCAPTCHA alguien podria saltarse
la pagina y registrarse directo contra el servidor. Turnstile es gratis y casi nunca pide resolver imagenes.

## Pasos de la duena (ninguna clave va al repositorio ni al chat)

1. Crear una cuenta gratis en Cloudflare y entrar a **Turnstile**. Agregar un sitio con el dominio `reto-5aber.vercel.app`
   (y el dominio propio cuando exista). Modo: **Managed**. Copiar la **clave del sitio** (publica) y la **clave secreta**.
2. En Supabase: **Authentication > Attack Protection > Enable CAPTCHA protection**, proveedor **Cloudflare Turnstile**,
   pegar la **clave secreta** y guardar.
3. Pedir a Mistral que permita Turnstile en la CSP de `vercel.json`:
   `script-src ... https://challenges.cloudflare.com`, `frame-src https://challenges.cloudflare.com`,
   `connect-src ... https://challenges.cloudflare.com`.
4. Pasarle a Claude la **clave del sitio** (la publica). Se pone en `window.RS_TURNSTILE` del juego. La secreta nunca.
5. Probar en una ventana privada: al crear la cuenta debe salir "Verificando que eres una persona" y luego seguir.

## Como funciona

- `window.rsCaptcha()` muestra la verificacion y devuelve el token; si `RS_TURNSTILE` no esta definida devuelve vacio y no hace nada.
- El token se manda a Supabase en `captchaToken` al crear la cuenta (registro normal y activacion con llave).
- Si falla o pasan 60 s, devuelve vacio y Supabase rechaza el registro si el captcha esta activo.
