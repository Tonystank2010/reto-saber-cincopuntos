# Proyección de ganancias por plan (primer año cobrando)

Estimación del 4 de diciembre de 2026 para los planes de `PLANES-DE-COBRO.md`. **Son supuestos,
no promesas**: sirven para decidir qué planes lanzar primero. Revisar con un contador antes de
usarlos para pedir dinero o firmar contratos.

## Supuestos

- Los precios incluyen IVA del 19 %; el ingreso neto es precio ÷ 1,19.
- Pasarela (Wompi, Mercado Pago o similar) en ventas individuales: cerca de 3 % + $900 por pago.
  Colegios, Aula y universidades pagan por transferencia con factura (sin comisión de pasarela).
- El 20 % de las ventas individuales usa el descuento del 50 % para estratos 1 y 2 (−10 % del total).
- Costos fijos al año: servicios en la nube $2.280.000 (USD 45 al mes), dominio y correo $300.000,
  facturación electrónica $600.000, contador $3.600.000. **Total: $6.780.000.**
- No incluye impuesto de renta, salarios, publicidad ni el tiempo de la dueña.
- Tres escenarios para el primer año:
  - **Conservador**: unos 1.000 usuarios libres, casi solo ventas individuales.
  - **Medio**: unos 5.000 usuarios libres, 5 cursos Aula y un colegio privado.
  - **Optimista**: unos 20.000 usuarios libres, alianzas con colegios y una universidad.

## Ingreso neto por plan (al año)

Columnas: precio de venta · lo que queda por venta (sin IVA, pasarela ni descuento) · cantidad
vendida en cada escenario · ingreso neto en cada escenario.

| Plan | Precio | Neto por venta | Cantidad (cons. / medio / opt.) | Conservador | Medio | Optimista |
|---|---|---|---|---|---|---|
| Estudiante mensual | $14.900 | $10.057 | 120 / 480 / 1800 meses vendidos (10, 40 y 150 activos en promedio) | $1.206.793 | $4.827.172 | $18.101.894 |
| Estudiante 3 meses | $36.900 | $26.101 | 10 / 40 / 150 ventas | $261.013 | $1.044.051 | $3.915.189 |
| Temporada Saber | $59.900 | $42.875 | 40 / 200 / 800 ventas | $1.715.009 | $8.575.044 | $34.300.177 |
| Dúo mensual | $22.900 | $15.891 | 36 / 120 / 480 meses vendidos (3, 10 y 40 activos) | $572.077 | $1.906.923 | $7.627.693 |
| Dúo temporada | $89.900 | $64.754 | 10 / 50 / 200 ventas | $647.543 | $3.237.715 | $12.950.859 |
| Familiar mensual | $34.900 | $24.643 | 24 / 72 / 300 meses vendidos (2, 6 y 25 activos) | $591.424 | $1.774.271 | $7.392.797 |
| Familiar temporada | $139.900 | $101.219 | 5 / 25 / 100 ventas | $506.097 | $2.530.486 | $10.121.942 |
| Pase Simulacro | $9.900 | $6.410 | 50 / 300 / 1500 ventas | $320.505 | $1.923.028 | $9.615.142 |
| Universitario temporada | $64.900 | $46.522 | 10 / 60 / 250 ventas | $465.217 | $2.791.304 | $11.630.433 |
| Docente Pro | $29.900 | $23.329 | 24 / 96 / 360 meses vendidos (2, 8 y 30 activos) | $559.897 | $2.239.589 | $8.398.458 |
| Aula | $350.000 | $294.118 | 1 / 5 / 20 cursos | $294.118 | $1.470.588 | $5.882.353 |
| Colegio privado | $25.000 | $21.008 | 0 / 100 / 600 estudiantes (0, 1 y 4 colegios) | $0 | $2.100.840 | $12.605.042 |
| Colegio oficial | $8.000 | $6.723 | 0 / 200 / 1000 estudiantes | $0 | $1.344.538 | $6.722.689 |
| Universidad / Instituto | $30.000 | $25.210 | 0 / 0 / 300 estudiantes-semestre | $0 | $0 | $7.563.025 |
| **Total ingreso neto** | | | | **$7.139.692** | **$35.765.549** | **$156.827.695** |
| Costos fijos | | | | −$6.780.000 | −$6.780.000 | −$6.780.000 |
| **Ganancia antes de renta** | | | | **$359.692** | **$28.985.549** | **$150.047.695** |
| Ganancia por mes | | | | $29.974 | $2.415.462 | $12.503.975 |

## Lectura

1. **Temporada Saber es el plan que más deja** en los tres escenarios (cerca de una cuarta parte del
   ingreso). Conviene lanzarlo primero, junto con Dúo y Familiar en versión temporada.
2. **El escenario conservador apenas cubre costos.** Con solo ventas individuales y pocos usuarios,
   el contador y los servicios se comen casi todo; hace falta al menos un colegio o varios cursos Aula.
3. **Los colegios cambian la escala**: un solo colegio de 100 estudiantes deja lo mismo que unas 55
   Temporadas Saber, y se cobra una vez al año sin comisión de pasarela.
4. **Los planes mensuales dejan menos por peso vendido** por la comisión fija de la pasarela;
   por eso la recomendación es temporada y no mensual.
5. En el escenario optimista los costos de servidores suben (unos USD 100 más al mes, cerca de
   $5.000.000 al año) y probablemente haga falta contratar soporte; la ganancia real sería menor.

## Qué mirar cada mes

- Conversión de libre a pago (meta: 2 % a 5 %).
- Ventas de Temporada en enero–marzo y julio–agosto (antes de cada calendario del Saber 11).
- Colegios en conversación y cursos Aula vendidos.
- Reembolsos por retracto (si pasan de 5 %, revisar qué se promete en la página de planes).
