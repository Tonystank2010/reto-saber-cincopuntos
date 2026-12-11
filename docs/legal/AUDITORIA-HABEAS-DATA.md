# Auditoría técnica de protección de datos (Habeas Data) — RETO 5ABER

> **No es asesoría jurídica.** Es un inventario técnico para que un abogado
> (Ley 1581 de 2012, Decreto 1377 de 2013, Decreto 1074 de 2015) revise y decida.
> Sin secretos ni datos personales reales.

## 1. Qué datos se recogen

| Dato | Dónde vive | Para qué | Nota |
|---|---|---|---|
| Correo del estudiante | Supabase Auth | Cuenta, recuperar contraseña | Se normaliza para evitar duplicados |
| Nombre de usuario / nombre | `perfiles`, `auth.users` | Liga, rivales | Visible a otros en la Liga |
| Grado | `perfiles` | Contenido por nivel | |
| Progreso, XP, racha | `progreso.datos` | Juego, liga | Se sube a la nube |
| Correo del acudiente (opcional) | tabla de acudientes | Resumen semanal | Dato de un tercero adulto |
| Suscripción push (endpoint) | tabla push | Avisos | Se borra al desactivar |
| Llave de acceso usada | `privado.llaves_usos` | Control de acceso | Vincula llave con cuenta |

No se recogen: documento de identidad, teléfono, ubicación, fotos, datos sensibles.

## 2. Menores de edad (punto de mayor riesgo)
- Los estudiantes son menores. La ley exige respetar su interés superior y que
  el tratamiento de datos de menores sea de carácter excepcional (Art. 7 Ley 1581).
- Existe flujo de acudiente y política de privacidad (`public/legal/privacidad.html`,
  sección 4) y formato `docs/piloto/CONSENTIMIENTO-ACUDIENTES.md`.
- **Pendiente:** confirmar que el consentimiento del representante legal se pide
  **antes** de crear la cuenta, no después. Hoy la llave la entrega el colegio/docente.
  Un abogado debe decir si eso basta como autorización.

## 3. Lo que ya está bien
- Política de privacidad con 10 secciones (responsable, finalidad, menores,
  terceros, retención, derechos, seguridad).
- Descarga de mis datos (JSON) en Ajustes (portabilidad).
- Eliminar cuenta en el dispositivo; derecho al olvido descrito en la sección 8.
- Sin emojis/rastreadores publicitarios ni venta de datos (verificar con el dueño).
- Contraseñas con política fuerte en el servidor; llaves en esquema `privado`.

## 4. Brechas a revisar
1. **Borrado en la nube:** el botón borra lo local; confirmar un procedimiento
   (RPC o correo) que borre también `auth.users`, `perfiles`, `progreso`, push y
   acudientes, con plazo de respuesta (la ley da 15 días hábiles para reclamos).
2. **Visibilidad en la Liga:** un menor aparece con su nombre a otros menores.
   Valorar mostrar solo alias/apodo por defecto.
3. **Registro de bases de datos (RNBD):** la SIC puede exigir inscribirlas según el
   tamaño de la entidad responsable. Consultar con el abogado.
4. **Proveedores fuera de Colombia** (Supabase, Vercel): transferencia/transmisión
   internacional. Debe constar en la política y, si aplica, contrato de transmisión.
5. **Retención:** definir plazo de borrado de cuentas inactivas (ej. 12 meses) y
   dejarlo en la política (sección 7) y en una tarea programada.
6. **Pagos futuros:** si se activan, los datos de tarjeta los maneja solo la
   pasarela; el juego no los guarda. Reflejarlo en la política.
7. **Aviso en el registro:** casilla de aceptación de términos y política, con
   fecha y versión guardadas (evidencia de consentimiento).
8. **Canal de reclamos:** un correo visible del responsable para consultas y reclamos.

## 5. Tareas propuestas
- **Mistral (BD):** RPC `rs_borrar_mi_cuenta()` con RLS, y cron de cuentas inactivas.
- **Claude (juego):** casilla de consentimiento con versión/fecha; alias en Liga por defecto.
- **Dueña + abogado:** revisar política y términos, RNBD, contratos con proveedores.
