# Llaves de acceso, acudientes y verificación de correo (v102, 11-dic-2026)

Mientras se registra la aplicación en Google, nadie se registra libremente:

- cada cuenta nueva necesita una **llave de acceso** que entrega la dueña;
- quien tiene menos de 18 años debe escribir el **correo de su acudiente**;
- el acudiente autoriza la cuenta y puede recibir un **resumen semanal**.

Nada de esto está aplicado ni desplegado todavía. Esta guía dice cómo hacerlo, en orden.

## 1. Qué cambió en el juego (ya está en el código)

El formulario de registro ahora pide, todo obligatorio:

- la prueba: Saber 11, Saber Pro o Saber TyT;
- la llave de acceso;
- el curso;
- la edad (18 años o más / menos de 18);
- el correo del acudiente, si la persona tiene menos de 18.

Antes de crear la cuenta, el juego le pregunta a la nube si la llave sirve. Solo recibe "sí" o "no", y la llave no se gasta en ese paso.

Al registrarse, el servidor vuelve a exigir la llave y la gasta. Por eso, aunque alguien se salte el formulario, no puede crear una cuenta en la nube sin una llave válida.

> Mientras la migración no esté aplicada, el formulario mostrará "No pudimos comprobar la llave de acceso", porque la función del servidor todavía no existe. **Aplica la migración antes de publicar esta versión del juego.**

## 2. Aplicar la migración (una vez)

1. Haz un respaldo (supabase/BACKUP.md, sección 6).
2. En el SQL Editor de Supabase, pega y ejecuta `supabase/migrations/20261211100000_llaves_y_acudientes.sql`.
3. Comprueba que el registro de llaves funciona:

   ```sql
   select public.rs_llave_valida('RS-AAAA-BBBB-CCCC');
   ```

   Debe devolver `false`, porque esa llave no existe.

La migración se probó en un Postgres local con pgTAP (`supabase/tests/llaves_acudientes.sql`, 27 pruebas). Las pruebas anteriores siguen pasando.

## 3. Crear y entregar llaves

En el SQL Editor:

```sql
-- 15 llaves de un uso, que vencen en 30 días, con una nota para recordar a quién se dieron
select * from privado.rs_crear_llaves(15, 'Piloto 15 estudiantes', 1, 30);
```

Copia la lista y entrega **una llave a cada estudiante**, por un canal privado. Cada llave sirve para una sola cuenta.

Otras opciones:

- **Ver cuáles se usaron:**

  ```sql
  select codigo, nota, usos, usos_max, vence, activa from privado.llaves_acceso order by creada desc;
  ```

- **Desactivar una llave:**

  ```sql
  update privado.llaves_acceso set activa = false where codigo = 'RS-....';
  ```

- **Llave de varios usos**, por ejemplo para un salón de 30:

  ```sql
  select * from privado.rs_crear_llaves(1, 'Salón 11B', 30, 15);
  ```

- **Crear una cuenta a mano** desde el panel de Supabase (Authentication → Add user): primero permite ese correo.

  ```sql
  insert into privado.correos_permitidos (correo, nota) values ('persona@correo.com', 'cuenta creada a mano');
  ```

## 4. Verificación de correo

El juego ya maneja la confirmación del alta: muestra "revisa tu correo", permite reenviar el enlace y permite recuperar la contraseña. Falta encenderla en Supabase:

1. **Authentication → Sign In / Providers → Email:** activa **Confirm email**.
2. **Authentication → Emails → SMTP Settings:** configura un SMTP propio.

   El correo de Supabase sin SMTP propio solo entrega a los miembros del equipo del proyecto. Los estudiantes no recibirían el enlace.

   La opción gratuita es una cuenta de Gmail con "contraseña de aplicación":

   - Cuenta de Google → Seguridad → Verificación en 2 pasos → Contraseñas de aplicación.
   - Host `smtp.gmail.com`, puerto `465`, usuario: el correo, contraseña: la de aplicación.

   Gmail permite unos 500 correos al día.
3. **Authentication → URL Configuration:** la URL del sitio debe ser la del juego, para que el enlace del correo vuelva al juego.

La contraseña de aplicación se escribe **solo** en el panel de Supabase. Nunca va en el repositorio ni en el chat.

## 5. Resumen semanal a los acudientes

**Qué hace.** La función `supabase/functions/resumen-acudientes` corre una vez por semana:

- A los acudientes que **ya autorizaron** les manda el resumen: días de práctica, preguntas respondidas y aciertos de la semana, con el enlace a su panel.
- A los acudientes que **aún no autorizan** les manda **una sola vez** el correo para autorizar.

**El panel.** El acudiente lo abre en `https://<dominio>/acudiente.html?t=<token>`; el enlace llega en el correo. Desde ahí:

- ve los números;
- autoriza los resúmenes o deja de recibirlos.

El panel nunca muestra correos, respuestas ni ids.

### Despliegue

Solo con autorización de la dueña.

1. Guarda los secretos de la función. Cada valor se escribe en la terminal o en el panel, nunca en el repositorio:

   ```bash
   supabase secrets set SMTP_HOST=smtp.gmail.com SMTP_USUARIO=<correo> SMTP_CLAVE=<contraseña de aplicación> SMTP_DESDE="Reto 5aber <correo>" URL_JUEGO=https://<dominio>
   ```

2. Despliega:

   ```bash
   supabase functions deploy resumen-acudientes
   ```

3. Prueba sin enviar nada:

   ```sql
   select net.http_post(
     url := 'https://ifvfqjveresbgrupfqae.supabase.co/functions/v1/resumen-acudientes',
     headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' ||
       (select decrypted_secret from vault.decrypted_secrets where name = 'rs_service_role')),
     body := '{"prueba": true}'::jsonb);
   ```

   La respuesta dice cuántos resúmenes e invitaciones saldrían.
4. Programa el envío semanal: domingos a las 6 p. m. de Colombia, que son las 23:00 UTC.

   ```sql
   select cron.schedule('rs-resumen-acudientes', '0 23 * * 0', $$
     select net.http_post(
       url := 'https://ifvfqjveresbgrupfqae.supabase.co/functions/v1/resumen-acudientes',
       headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' ||
         (select decrypted_secret from vault.decrypted_secrets where name = 'rs_service_role')),
       body := '{}'::jsonb, timeout_milliseconds := 60000)
   $$);
   ```

## 6. Límites que conviene saber

- El juego funciona en el navegador. Alguien que no tenga llave podría jugar **solo en su dispositivo**, sin nube, si manipula la página. No puede crear cuenta en la nube, ni aparecer en la liga, ni guardar progreso en el servidor.
- Las cifras de la semana salen de lo que el juego sube a la nube (`progreso.datos`). Si el estudiante juega sin conexión, el resumen lo cuenta cuando se sincronice.
- La política de privacidad (sección 4) ya describe el correo del acudiente y el resumen semanal. Igual que el resto del documento, debe revisarla una persona con conocimiento jurídico (Ley 1581 de 2012, menores de edad).
