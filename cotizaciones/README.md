# Cotización de servicios · Reto Saber Cincopuntos

Fecha de la cotización: 1 de diciembre de 2026.
Todos los precios están en dólares (USD), **sin impuestos**. Los cobros son con tarjeta de crédito,
y el banco puede sumar una comisión por la compra internacional y aplicar su tasa de cambio.

> Antes de pagar, confirma cada precio en la página oficial (enlaces al final). Las cifras
> marcadas con **(oficial)** salen de la cuenta de Vercel o de la documentación de Supabase.
> Las marcadas con **(verificar)** salen de fuentes secundarias de 2026 y pueden haber cambiado.

---

## 1. Resumen: cuánto cuesta al mes

| Escenario | Para qué momento | Vercel | Supabase | Correo (Resend) | Dominio | **Total al mes** | **Total primer año** |
|---|---|---|---|---|---|---|---|
| A. Actual (gratis) | Pruebas y piloto sin cobro a usuarios | 0 | 0 | 0 | sin dominio | **0** | **0** |
| B. Lanzamiento | Ya se venden planes; hasta unos miles de estudiantes | 20 | 25 | 0 | 0,58 | **45,58** | **546,99** |
| C. Crecimiento | Colegios enteros; decenas de miles de estudiantes | 20 | 30 | 20 | 0,58 | **70,58** | **846,99** |

Cómo se calcularon:
- B = Vercel Pro (20) + Supabase Pro con cómputo Micro (25) + Resend Free (0) + dominio 6,99 al año (6,99 / 12 = 0,58). Al año: 45 x 12 + 6,99 = 546,99.
- C = Vercel Pro (20) + Supabase Pro con cómputo Small (25 + 5) + Resend Pro (20) + dominio. Al año: 70 x 12 + 6,99 = 846,99. Desde el segundo año el dominio cuesta 12,03 al año (unos 1,00 al mes).

Para pasar a pesos colombianos: total en USD x TRM del día de la compra (consultar la TRM del Banco de la República) + impuestos.

**Recomendación:** seguir en el escenario A mientras el juego sea un piloto gratuito. Pasar al
escenario B **antes** de cobrar el primer plan, porque el plan Hobby de Vercel no permite uso
comercial y el plan Free de Supabase no tiene copias de seguridad y se pausa si pasa una semana sin uso.

---

## 2. Vercel (donde se publica el juego)

| Plan | Precio | Qué incluye | Para el proyecto |
|---|---|---|---|
| Hobby | Gratis | Proyectos personales **sin fines comerciales**. Cerca de 100 GB de transferencia al mes y 4 horas de CPU activa. Un solo miembro. | Es el plan de hoy. Sirve para el piloto. |
| Pro | 20 USD por miembro al mes **(verificar)** | Uso comercial permitido. 1 TB de transferencia incluida, más miembros en el equipo, analítica, protección de despliegues, soporte por correo. Excedentes desde 0,15 USD por GB y 0,128 USD por hora de CPU activa **(verificar)**. | Obligatorio cuando se cobren planes. Con un solo miembro basta. |
| Enterprise | A convenir con ventas | SLA, seguridad avanzada, soporte dedicado. | No hace falta. |

Notas:
- El juego es un archivo estático (no usa funciones del servidor de Vercel), así que el consumo
  real es casi todo transferencia. Con 1 TB al mes caben de sobra varias decenas de miles de estudiantes.
- En Pro se puede poner un **tope de gasto** (Spend Management) para no tener sorpresas.

### Dominio propio (opcional)

| Concepto | Precio | Fuente |
|---|---|---|
| `5abercincopuntos.com`, primer año | 6,99 USD | Cotización de la cuenta de Vercel **(oficial)** |
| Renovación anual | 12,03 USD | **(oficial)** |
| Transferencia a otro registrador | 12,03 USD | **(oficial)** |

Condiciones de la compra en Vercel: la renovación automática queda activa, la compra no se
reembolsa, los impuestos se cobran aparte y se carga a la tarjeta del equipo `reto-saber`.
Hoy el dominio **no está comprado** (sigue disponible). Mientras no se compre, el juego se
usa en `reto-saber-cincopuntos.vercel.app`.

---

## 3. Supabase (base de datos, cuentas y nube)

| Plan | Precio | Qué incluye | Para el proyecto |
|---|---|---|---|
| Free | Gratis | 2 proyectos activos, base de datos de 500 MB, 50.000 usuarios activos al mes, 1 GB de archivos. **Se pausa tras 7 días sin actividad** y **no tiene copias de seguridad** en el panel. | Es el plan de hoy. |
| Pro | 25 USD al mes **(oficial)** | Incluye 10 USD de crédito de cómputo, que paga un proyecto Micro. 8 GB de disco (luego 0,125 USD por GB al mes), 100 GB de archivos, 250 GB de transferencia, 100.000 usuarios activos al mes (luego unos 0,00325 USD por usuario). Copias diarias de 7 días. Nunca se pausa. Tope de gasto activado por defecto. | Recomendado para el lanzamiento. |
| Team | 599 USD al mes **(oficial)** | Lo de Pro más SSO, roles por equipo, registros de auditoría y copias de 14 días. | No hace falta. |
| Enterprise | A convenir | SLA, soporte dedicado. | No hace falta. |

### Tamaño del servidor (cómputo) en el plan Pro

| Tamaño | Precio aproximado al mes | Costo real con el crédito de 10 USD |
|---|---|---|
| Micro (1 GB RAM) | 10 USD (0,01344 USD por hora) **(oficial)** | 0 (lo cubre el crédito) |
| Small (2 GB RAM) | 15 USD | 5 USD |
| Medium (4 GB RAM) | 60 USD | 50 USD |

Micro alcanza para el lanzamiento. Pasar a Small cuando haya muchos estudiantes conectados
a la vez (por ejemplo, un simulacro con varios colegios a la misma hora).

### Complementos opcionales de Supabase

| Complemento | Precio aproximado | Cuándo |
|---|---|---|
| Dominio propio para la API (`api.tudominio.com`) | 10 USD al mes | Solo por imagen; el juego funciona sin él. |
| Recuperación a un punto en el tiempo (PITR) | Desde 100 USD al mes **(verificar)** | Solo si se manejan datos que no pueden perderse ni un día. |
| IPv4 dedicada | Unos 4 USD al mes **(verificar)** | No hace falta para este proyecto. |

---

## 4. Correo de las cuentas (Resend) · recomendado

El correo de confirmación y de "olvidé mi contraseña" hoy sale del servidor de prueba de
Supabase, que solo envía unos pocos correos por hora a todo el proyecto y "según disponibilidad".
Si un colegio entero se registra el mismo día, los correos no van a llegar. Supabase
recomienda conectar un servidor SMTP propio; Resend es el más sencillo.

| Plan | Precio | Qué incluye |
|---|---|---|
| Free | Gratis | 3.000 correos al mes, máximo 100 al día **(verificar)** |
| Pro | 20 USD al mes | 50.000 correos al mes; excedentes cerca de 0,90 USD por cada 1.000 **(verificar)** |

Nota: Resend pide un dominio propio verificado para enviar a cualquier dirección. Por eso el
dominio (sección 2) se vuelve necesario cuando se conecte el correo.

---

## 5. Otros gastos que pueden aparecer

| Concepto | Precio | Comentario |
|---|---|---|
| Correo profesional (`contacto@tudominio.com`) con Zoho Mail o Google Workspace | **(verificar)** en sus páginas | Opcional. Zoho tiene un plan gratuito para pocos usuarios. |
| Cuenta de desarrollador de Google Play | 25 USD una sola vez | Solo si se publica la app en la tienda. Hoy se instala como PWA, sin tienda. |
| Cuenta de desarrollador de Apple | 99 USD al año | Solo si se publica en la App Store. No es necesario por ahora. |
| GitHub | 0 | El plan gratis alcanza para el repositorio y las pruebas automáticas. |

---

## 6. Qué contratar y en qué orden

1. **Hoy:** nada. Mantener Vercel Hobby y Supabase Free mientras sea piloto gratuito.
2. **Antes de cobrar el primer plan:** Supabase Pro (25 USD) y Vercel Pro (20 USD).
3. **Cuando se quiera dominio propio:** comprar el dominio (6,99 USD el primer año) y
   conectar Resend Free para los correos de las cuentas.
4. **Cuando haya colegios enteros usando el juego:** Supabase cómputo Small y Resend Pro.

---

## 7. Fuentes

- Cotización del dominio: consulta directa a la cuenta del equipo `reto-saber` en Vercel (1 de diciembre de 2026).
- Vercel: https://vercel.com/pricing y https://vercel.com/docs/plans/hobby
- Supabase: https://supabase.com/pricing, https://supabase.com/docs/guides/platform/compute-and-disk y https://supabase.com/docs/guides/auth/auth-smtp
- Resend: https://resend.com/pricing
- Términos de Vercel para dominios: https://vercel.com/legal/terms
- Fuentes secundarias consultadas: schematichq.com (precios de Vercel y Supabase 2026), massivegrid.com (Vercel 2026), costbench.com (Resend).
