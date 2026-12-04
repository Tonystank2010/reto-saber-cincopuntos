# Proyección de ganancias por plan (primer año cobrando)

Versión detallada del 4 de diciembre de 2026 para los planes de `PLANES-DE-COBRO.md`. **Son
supuestos, no promesas**: sirven para decidir qué planes lanzar primero y cuánto gastar. Revisar
con un contador antes de usarlos para pedir dinero, un crédito o firmar contratos.

## Resumen

| | Conservador | Medio | Optimista |
|---|---|---|---|
| Usuarios libres en el año | unos 4.000 | unos 20.000 | unos 85.000 |
| Clientes que pagan (individuales) | unos 155 | unos 790 | unos 3.430 |
| Instituciones | 1 curso Aula | 5 cursos Aula, 1 colegio privado, 1 oficial | 20 cursos Aula, 4 colegios privados, varios oficiales, 1 universidad |
| Ingreso neto | $7,1 M | $35,5 M | $155,8 M |
| Costos | $6,7 M | $11,5 M | $41,3 M |
| **Ganancia antes de impuestos** | **$0,4 M** | **$24,1 M** | **$114,6 M** |
| Ganancia después de reservar impuestos | −$0,1 M | $21,2 M | $102,1 M |

Los tres escenarios suponen que cerca del 4 % de los usuarios libres termina pagando algo en el
año. Esta versión incluye publicidad, soporte y más servidores en los escenarios grandes, por eso
la ganancia es menor que en la primera versión.

## Supuestos generales

- Precios con IVA del 19 % incluido.
- Pasarela de pagos en ventas individuales y Docente Pro: cerca de 3 % + $900 por pago.
  Colegios, Aula y universidades pagan por transferencia con factura, sin comisión.
- El 20 % de los compradores individuales usa el descuento del 50 % para estratos 1 y 2.
- Lanzamiento en enero de 2027; dólar a unos $4.200.
- No incluye salarios de la dueña, inversión inicial ni devoluciones por retracto.

## 1. Cuánto queda de cada venta

| Plan | Precio | IVA (19 %) | Pasarela | Descuento promedio | **Neto** | Queda |
|---|---|---|---|---|---|---|
| Estudiante mensual | $14.900 | $2.379 | $1.347 | $1.252 | **$9.922** | 67 % |
| Estudiante 3 meses | $36.900 | $5.892 | $2.007 | $3.101 | **$25.901** | 70 % |
| Temporada Saber | $59.900 | $9.564 | $2.697 | $5.034 | **$42.606** | 71 % |
| Dúo mensual | $22.900 | $3.656 | $1.587 | $1.924 | **$15.732** | 69 % |
| Dúo temporada | $89.900 | $14.354 | $3.597 | $7.555 | **$64.395** | 72 % |
| Familiar mensual | $34.900 | $5.572 | $1.947 | $2.933 | **$24.448** | 70 % |
| Familiar temporada | $139.900 | $22.337 | $5.097 | $11.756 | **$100.710** | 72 % |
| Pase Simulacro | $9.900 | $1.581 | $1.197 | $832 | **$6.290** | 64 % |
| Universitario temporada | $64.900 | $10.362 | $2.847 | $5.454 | **$46.237** | 71 % |
| Docente Pro | $29.900 | $4.774 | $1.797 | $0 | **$23.329** | 78 % |
| Aula | $350.000 | $55.882 | $0 | $0 | **$294.118** | 84 % |
| Colegio privado | $25.000 | $3.992 | $0 | $0 | **$21.008** | 84 % |
| Colegio oficial | $8.000 | $1.277 | $0 | $0 | **$6.723** | 84 % |
| Universidad / Instituto | $30.000 | $4.790 | $0 | $0 | **$25.210** | 84 % |

El descuento promedio es el 10 % del valor sin IVA (el 20 % de los compradores individuales usa el 50 % de estratos 1 y 2). Los planes baratos pierden más por la comisión fija de $900: del Pase Simulacro queda solo el 64 %.

## 2. Costos por mes

| Concepto | Conservador | Medio | Optimista |
|---|---|---|---|
| Supabase Pro | $95.000 | $95.000 | $95.000 |
| Supabase: más capacidad | $0 | $100.000 | $420.000 |
| Vercel Pro | $85.000 | $85.000 | $85.000 |
| Dominio y correo | $25.000 | $25.000 | $25.000 |
| Facturación electrónica | $50.000 | $50.000 | $80.000 |
| Contador | $300.000 | $300.000 | $450.000 |
| Correo transaccional (Resend) | $0 | $0 | $85.000 |
| Soporte a medio tiempo | $0 | $0 | $1.200.000 |
| Publicidad en redes | $0 | $300.000 | $1.000.000 |
| **Total al mes** | **$555.000** | **$955.000** | **$3.440.000** |
| **Total al año** | **$6.660.000** | **$11.460.000** | **$41.280.000** |

USD convertidos a unos $4.200. En el escenario conservador no hay publicidad pagada ni soporte; en el optimista se contrata soporte a medio tiempo y se amplía la base de datos.

## 3. Resultado del año por escenario

| | Conservador | Medio | Optimista |
|---|---|---|---|
| Ventas brutas (con IVA) | $10.025.100 | $49.445.700 | $214.546.000 |
| Ingreso neto | $7.085.370 | $35.522.143 | $155.831.149 |
| Costos del año | −$6.660.000 | −$11.460.000 | −$41.280.000 |
| **Ganancia antes de impuestos** | **$425.370** | **$24.062.143** | **$114.551.149** |
| Reserva para impuestos (8 % del ingreso neto, por confirmar) | −$566.830 | −$2.841.771 | −$12.466.492 |
| **Ganancia estimada después de impuestos** | **−$141.460** | **$21.220.372** | **$102.084.657** |
| Margen sobre el ingreso neto | −2 % | 60 % | 66 % |

La reserva del 8 % es solo una guía para no gastarse la plata de los impuestos; el valor real depende del régimen (por ejemplo Régimen Simple) y lo define el contador.

## 4. Mes a mes, escenario medio

| Mes | Individuales | Docentes | Instituciones | Ingreso neto | Costos | Resultado | Acumulado |
|---|---|---|---|---|---|---|---|
| Ene | $2.054.598 | $89.584 | $0 | $2.144.181 | −$955.000 | $1.189.181 | $1.189.181 |
| Feb | $3.676.134 | $134.375 | $2.949.580 | $6.760.089 | −$955.000 | $5.805.089 | $6.994.270 |
| Mar | $2.324.811 | $179.167 | $491.597 | $2.995.575 | −$955.000 | $2.040.575 | $9.034.846 |
| Abr | $1.531.938 | $179.167 | $0 | $1.711.105 | −$955.000 | $756.105 | $9.790.950 |
| May | $1.703.755 | $179.167 | $0 | $1.882.922 | −$955.000 | $927.922 | $10.718.872 |
| Jun | $2.131.496 | $201.563 | $0 | $2.333.059 | −$955.000 | $1.378.059 | $12.096.931 |
| Jul | $3.523.928 | $223.959 | $491.597 | $4.239.483 | −$955.000 | $3.284.483 | $15.381.414 |
| Ago | $3.668.925 | $223.959 | $983.193 | $4.876.078 | −$955.000 | $3.921.078 | $19.302.492 |
| Sep | $1.787.861 | $201.563 | $0 | $1.989.424 | −$955.000 | $1.034.424 | $20.336.916 |
| Oct | $1.959.679 | $201.563 | $0 | $2.161.242 | −$955.000 | $1.206.242 | $21.543.158 |
| Nov | $2.215.602 | $223.959 | $0 | $2.439.561 | −$955.000 | $1.484.561 | $23.027.719 |
| Dic | $1.787.861 | $201.563 | $0 | $1.989.424 | −$955.000 | $1.034.424 | $24.062.143 |
| **Año** | **$28.366.588** | **$2.239.589** | **$4.915.966** | **$35.522.143** | **−$11.460.000** | **$24.062.143** | |

## 5. Mes a mes, escenario conservador

| Mes | Individuales | Docentes | Instituciones | Ingreso neto | Costos | Resultado | Acumulado |
|---|---|---|---|---|---|---|---|
| Ene | $436.274 | $22.396 | $0 | $458.670 | −$555.000 | −$96.330 | −$96.330 |
| Feb | $736.602 | $33.594 | $176.471 | $946.666 | −$555.000 | $391.666 | $295.336 |
| Mar | $507.756 | $44.792 | $29.412 | $581.959 | −$555.000 | $26.959 | $322.295 |
| Abr | $358.762 | $44.792 | $0 | $403.553 | −$555.000 | −$151.447 | $170.848 |
| May | $393.014 | $44.792 | $0 | $437.806 | −$555.000 | −$117.194 | $53.654 |
| Jun | $484.956 | $50.391 | $0 | $535.347 | −$555.000 | −$19.653 | $34.001 |
| Jul | $760.145 | $55.990 | $29.412 | $845.547 | −$555.000 | $290.547 | $324.548 |
| Ago | $761.847 | $55.990 | $58.824 | $876.660 | −$555.000 | $321.660 | $646.208 |
| Sep | $416.451 | $50.391 | $0 | $466.842 | −$555.000 | −$88.158 | $558.050 |
| Oct | $450.704 | $50.391 | $0 | $501.095 | −$555.000 | −$53.905 | $504.144 |
| Nov | $508.394 | $55.990 | $0 | $564.383 | −$555.000 | $9.383 | $513.528 |
| Dic | $416.451 | $50.391 | $0 | $466.842 | −$555.000 | −$88.158 | $425.370 |
| **Año** | **$6.231.355** | **$559.897** | **$294.118** | **$7.085.370** | **−$6.660.000** | **$425.370** | |

## 6. Mes a mes, escenario optimista

| Mes | Individuales | Docentes | Instituciones | Ingreso neto | Costos | Resultado | Acumulado |
|---|---|---|---|---|---|---|---|
| Ene | $8.345.312 | $335.938 | $0 | $8.681.250 | −$3.440.000 | $5.241.250 | $5.241.250 |
| Feb | $15.031.022 | $503.907 | $18.151.261 | $33.686.190 | −$3.440.000 | $30.246.190 | $35.487.440 |
| Mar | $9.403.952 | $671.877 | $3.277.311 | $13.353.139 | −$3.440.000 | $9.913.139 | $45.400.580 |
| Abr | $6.137.376 | $671.877 | $0 | $6.809.253 | −$3.440.000 | $3.369.253 | $48.769.833 |
| May | $6.840.926 | $671.877 | $0 | $7.512.803 | −$3.440.000 | $4.072.803 | $52.842.635 |
| Jun | $8.575.479 | $755.861 | $0 | $9.331.341 | −$3.440.000 | $5.891.341 | $58.733.976 |
| Jul | $14.280.158 | $839.846 | $3.277.311 | $18.397.314 | −$3.440.000 | $14.957.314 | $73.691.290 |
| Ago | $14.933.736 | $839.846 | $8.067.227 | $23.840.808 | −$3.440.000 | $20.400.808 | $94.092.099 |
| Sep | $7.168.380 | $755.861 | $0 | $7.924.241 | −$3.440.000 | $4.484.241 | $98.576.339 |
| Oct | $7.871.929 | $755.861 | $0 | $8.627.791 | −$3.440.000 | $5.187.791 | $103.764.130 |
| Nov | $8.902.933 | $839.846 | $0 | $9.742.778 | −$3.440.000 | $6.302.778 | $110.066.909 |
| Dic | $7.168.380 | $755.861 | $0 | $7.924.241 | −$3.440.000 | $4.484.241 | $114.551.149 |
| **Año** | **$114.659.582** | **$8.398.458** | **$32.773.109** | **$155.831.149** | **−$41.280.000** | **$114.551.149** | |

Supuestos de calendario: las Temporadas y pases se venden más en enero–febrero (calendario A empieza a prepararse) y julio–agosto (antes del Saber 11 de agosto); los colegios pagan sobre todo en febrero, al iniciar el año escolar; las universidades en febrero y agosto; los planes mensuales crecen poco a poco durante el año.

## 7. Cuántas ventas de un solo plan cubren los costos

| Plan | Neto por venta | Conservador | Medio | Optimista |
|---|---|---|---|---|
| Estudiante mensual | $9.922 | 672 | 1.156 | 4.161 |
| Estudiante 3 meses | $25.901 | 258 | 443 | 1.594 |
| Temporada Saber | $42.606 | 157 | 269 | 969 |
| Dúo mensual | $15.732 | 424 | 729 | 2.624 |
| Dúo temporada | $64.395 | 104 | 178 | 642 |
| Familiar mensual | $24.448 | 273 | 469 | 1.689 |
| Familiar temporada | $100.710 | 67 | 114 | 410 |
| Pase Simulacro | $6.290 | 1.059 | 1.822 | 6.563 |
| Universitario temporada | $46.237 | 145 | 248 | 893 |
| Docente Pro | $23.329 | 286 | 492 | 1.770 |
| Aula | $294.118 | 23 | 39 | 141 |
| Colegio privado | $21.008 | 318 | 546 | 1.965 |
| Colegio oficial | $6.723 | 991 | 1.705 | 6.141 |
| Universidad / Instituto | $25.210 | 265 | 455 | 1.638 |

Ejemplo: en el escenario medio bastan unas 269 Temporadas Saber al año, o 39 cursos Aula, para no perder dinero.

## 8. Qué pasa si cambia la conversión

Conversión = porcentaje de usuarios libres que paga algo en el año. Ingreso individual promedio por cliente que paga: unos $36.044 (mezcla del escenario medio). Sin colegios y con los costos del escenario medio:

| Usuarios libres | 1 % | 2 % | 3 % | 5 % |
|---|---|---|---|---|
| 1.000 | −$11.099.561 | −$10.739.121 | −$10.378.682 | −$9.657.803 |
| 5.000 | −$9.657.803 | −$7.855.605 | −$6.053.408 | −$2.449.013 |
| 10.000 | −$7.855.605 | −$4.251.210 | −$646.815 | $6.561.975 |
| 20.000 | −$4.251.210 | $2.957.580 | $10.166.370 | $24.583.949 |
| 50.000 | $6.561.975 | $24.583.949 | $42.605.924 | $78.649.873 |

Cada celda es la ganancia del año antes de impuestos. Sin colegios ni cursos Aula, hacen falta unos 20.000 usuarios libres con 2 % de conversión (o 10.000 con 5 %) para empezar a ganar.

## 9. Mirada a tres años (escenario medio)

| | Año 1 (2027) | Año 2 (2028) | Año 3 (2029) |
|---|---|---|---|
| Ingreso neto | $35.522.143 | $63.939.858 | $103.014.216 |
| Costos | −$11.460.000 | −$16.044.000 | −$21.774.000 |
| Ganancia antes de impuestos | $24.062.143 | $47.895.858 | $81.240.216 |

Supone que los usuarios crecen 80 % el segundo año y 60 % el tercero, y que los costos crecen más despacio (más servidores, soporte y publicidad).

## 10. Conclusiones

1. **Temporada Saber, Dúo y Familiar por temporada** dejan el 71–72 % de cada venta y son el
   corazón del negocio individual. Familiar temporada es el plan individual que más deja por venta.
2. **Aula es el plan más eficiente**: con 39 cursos al año se cubren todos los costos del escenario
   medio, y deja el 84 % de lo que se cobra.
3. **El Pase Simulacro y el plan Estudiante mensual dejan poco** por la comisión fija; sirven como
   puerta de entrada, no como fuente principal.
4. **Febrero y julio–agosto son los meses fuertes.** Conviene tener lista la página de planes y la
   publicidad antes de enero y antes de julio, y guardar caja de esos meses para los meses flojos.
5. **El escenario conservador no da ganancia** después de impuestos: si en los primeros tres
   meses las ventas van por ese camino, hay que vender a colegios antes de gastar en publicidad.
6. Gastar en publicidad solo cuando la conversión llegue al 2 % o más; antes, el dinero se pierde.
