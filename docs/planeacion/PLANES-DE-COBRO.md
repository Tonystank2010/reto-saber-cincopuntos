# Planes de cobro de RETO 5ABER (propuesta)

Propuesta del 4 de diciembre de 2026 para decidir con la dueña. Los precios son orientativos, en
pesos colombianos e IVA incluido; deben revisarse con un contador antes de publicarlos. Respetan
los términos v2: la versión gratis sigue existiendo, el paso a pago es voluntario y **no hay
renovación automática obligatoria** (se paga por periodo; renovar es opcional).

---

## 1. Principios

1. **Gratis de verdad**: un estudiante sin dinero puede prepararse con la versión libre.
2. **Pagar por más práctica y más seguimiento**, no por lo básico.
3. **Sin sorpresas**: precio final visible, sin cobros escondidos, retracto en 5 días hábiles.
4. **Pagos colombianos**: Nequi, Daviplata, PSE, tarjetas y efectivo (Efecty), a través de una
   pasarela (Wompi, Mercado Pago, ePayco o PayU). El juego nunca ve los datos de la tarjeta.
5. **Temporada Saber**: muchos estudiantes solo necesitan el juego hasta el día de la prueba;
   por eso hay planes por temporada, no solo mensuales.

## 2. Planes para personas

| Plan | Para quién | Precio | Incluye |
|---|---|---|---|
| **Libre** | Cualquier estudiante | $0 | 5 lecciones al día, repaso de errores, Liga semanal, 1 simulacro corto al mes, progreso en la nube |
| **Estudiante** | Una persona | $14.900 al mes · $36.900 por 3 meses | Lecciones ilimitadas, simulacros completos ilimitados, explicaciones paso a paso, puntaje estimado, sin menciones de patrocinadores |
| **Temporada Saber** | Quien presenta la prueba en los próximos meses | $59.900 hasta el día de la prueba (máximo 6 meses) | Todo lo de Estudiante, plan de estudio semanal hasta la fecha y 3 informes de avance |
| **Dúo** | Dos personas que estudian juntas (hermanos, amigos, pareja) | $22.900 al mes · $89.900 la temporada | 2 cuentas Estudiante, duelos privados entre los dos, meta compartida y racha en pareja |
| **Familiar** | Hasta 5 estudiantes de un hogar y su acudiente | $34.900 al mes · $139.900 la temporada | 5 cuentas Estudiante, panel del acudiente con el avance de cada uno, informe mensual por correo, control del tiempo de uso |
| **Pase Simulacro** | Quien solo quiere medirse | $9.900 pago único | 3 simulacros completos con informe por competencia, válidos por 60 días |
| **Universitario Saber Pro / TyT** | Estudiantes de últimos semestres | $16.900 al mes · $64.900 la temporada | Módulos genéricos de Saber Pro o TyT, simulacros y plan hasta la fecha |

Descuentos sugeridos:
- **Estrato 1 y 2 o colegio oficial rural**: 50 % con verificación simple (código del colegio).
- **Referidos**: 1 mes gratis por cada amigo que pague su primer mes (máximo 6 al año).
- **Pago anticipado de la temporada**: ya incluido en el precio de temporada (cerca de 2 meses gratis).

## 3. Planes para docentes e instituciones

| Plan | Para quién | Precio | Incluye |
|---|---|---|---|
| **Docente Libre** | Un docente | $0 | 1 grupo de hasta 40 estudiantes (en plan Libre), tareas y progreso del grupo |
| **Docente Pro** | Docentes particulares y preuniversitarios pequeños | $29.900 al mes | 3 grupos, informes por competencia, exportar a Excel; los estudiantes siguen en su propio plan |
| **Aula** | Un curso | $350.000 por curso de hasta 40 estudiantes, por año escolar | Plan Estudiante para todo el curso y Docente Pro para su director de grupo |
| **Colegio** | Instituciones privadas | Desde $25.000 por estudiante al año (mínimo 60 estudiantes); $20.000 desde 300 | Todos los grados de 9.º a 11.º, panel de rectoría, simulacro institucional, soporte prioritario |
| **Colegio oficial** | Colegios públicos | Tarifa social: $8.000 por estudiante al año, o gratis con patrocinio | Igual que Colegio |
| **Universidad / Instituto** | IES para Saber Pro o TyT | Desde $30.000 por estudiante al semestre | Plan Universitario y panel por programa |
| **Aliado** | Academias y preuniversitarios que quieren usar el juego con su marca | A convenir (licencia escrita) | Uso autorizado según la sección 7 de los términos |

## 4. Planes patrocinados

| Plan | Cómo funciona |
|---|---|
| **Apadrina un estudiante** | Una empresa o persona paga $59.900 por una Temporada Saber para un estudiante que no puede pagarla; recibe un certificado de aporte |
| **Patrocinio de colegio oficial** | Una empresa paga la tarifa social de un colegio y aparece como patrocinador en la versión del colegio (menciones discretas, sin publicidad a menores) |
| **Alcaldías y secretarías** | Licencia por municipio para todos los colegios oficiales, con informe agregado (sin datos personales) |

## 5. Qué hace falta para empezar a cobrar

1. RUT y razón social con NIT; contador para IVA y régimen tributario.
2. Facturación electrónica (proveedor autorizado por la DIAN).
3. Pasarela de pagos colombiana y su contrato.
4. Supabase Pro (sin pausas) y Vercel Pro (uso comercial): cerca de USD 45 al mes.
5. Tablas de planes, pagos y vigencias en la base (tarea de Mistral) y pantalla de planes en el
   juego (tarea de Claude), con webhooks de la pasarela.
6. Procedimiento de retracto y reversión del pago; contrato de licencia para colegios.
7. Revisión jurídica de términos, privacidad y consentimiento del acudiente.

## 6. Cuentas rápidas

- Costos fijos al cobrar: unos USD 45 al mes en servicios (cerca de $190.000) más dominio y correo.
- Punto de equilibrio: unas **13 suscripciones Estudiante** al mes, o **un curso con el plan Aula**
  al año, o 3 Temporadas Saber al mes.
- Si 5 % de 1.000 usuarios libres paga una Temporada Saber, entran cerca de $3.000.000 por temporada.

## 7. Recomendación para empezar

Empezar con solo tres planes: **Libre**, **Temporada Saber** (individual, Dúo y Familiar) y
**Aula** para colegios. Son fáciles de explicar, encajan con el calendario de la prueba y no
necesitan cobros mensuales automáticos. Los demás planes se agregan cuando haya demanda.
