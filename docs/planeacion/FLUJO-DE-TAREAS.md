# Flujo de tareas de RETO 5ABER (desde el 4 de diciembre de 2026)

El orden lo marca la decisión de la dueña: **primero proteger la idea legalmente y después
presentarla al público**. Las hojas para docentes ya están en PDF, pero no se envían hasta tener
la protección.

## El flujo de un vistazo

```mermaid
flowchart TD
  A[Producto listo para piloto\nT1–T9 hechas, pruebas en verde] --> B{¿Idea protegida?}
  B -- No --> L1[L1. Registro del software ante la DNDA\nDueña]
  L1 --> L2[L2. Solicitud de marca «Reto 5aber» ante la SIC\nDueña]
  L2 --> L3[L3. Acuerdos de confidencialidad\npara docentes revisores\nDueña]
  L3 --> B
  B -- Sí --> P1[P1. Enviar hojas PDF a 2 docentes\ncon el acuerdo firmado\nDueña]
  P1 --> P2[P2. Recibir marcas y comparar\ncon ANEXO-CLAVES\nDueña + Claude]
  P2 --> P3[P3. Corregir preguntas marcadas\nAmbigua o Error\nClaude]
  P3 --> P4[P4. Piloto pequeño con estudiantes\nDueña]
  P4 --> P5[P5. Revisar uso y fallas cada semana\nrs_uso_diario + registros\nClaude, solo lectura]
  P5 --> Q{¿Piloto estable?}
  Q -- No --> P3
  Q -- Sí --> PUB[Presentación al público]

  A -.en paralelo, sin exponer la idea.-> M1[M1. Explicaciones propias en GENPRO\nClaude o Mistral]
  A -.-> M2[M2. SQL: CHECK de push y auditoría\nMistral → Dueña aplica]
  A -.-> M3[M3. Avisos de guardado y de lección perdida\nClaude]
  A -.-> M4[M4. Versión fija en enviar-push y SRI\nClaude]
```

## Tareas

### Fase L · Protección legal (dueña; bloquea todo lo público)

| # | Tarea | Hecho cuando |
|---|---|---|
| L1 | Registrar el software (código y banco de preguntas) como obra ante la Dirección Nacional de Derecho de Autor (DNDA) | Hay certificado o número de radicado |
| L2 | Buscar y solicitar la marca «Reto 5aber» ante la Superintendencia de Industria y Comercio (SIC) | Hay número de solicitud |
| L3 | Preparar un acuerdo de confidencialidad para los docentes revisores | Los docentes lo firman antes de recibir las hojas |
| L4 | Completar razón social, NIT y canales en los términos, y pedir revisión jurídica (D7) | Términos revisados |

Las recomendaciones de esta fase son orientativas y no reemplazan la asesoría de un abogado
de propiedad intelectual.

### Fase P · Piloto (después de L1–L3)

| # | Tarea | Quién | Hecho cuando |
|---|---|---|---|
| P1 | Enviar `HOJA-SABER-11.pdf`, `HOJA-SABER-PRO.pdf` y `HOJA-SABER-TYT.pdf`. **Nunca** `ANEXO-CLAVES.pdf` | Dueña | 2 docentes las reciben |
| P2 | Comparar las marcas de los docentes con el anexo | Dueña + Claude | Lista de preguntas a corregir |
| P3 | Corregir las preguntas marcadas Ambigua o Error, con `tests/claves-banco.cjs` en verde | Claude | PR fusionado |
| P4 | Piloto con un grupo pequeño de estudiantes | Dueña | Grupo usando el juego una semana |
| P5 | Revisión semanal en solo lectura: uso (`rs_uso_diario`), `rs_ops_puntos`, avisos del asesor y errores de Vercel | Claude | Informe semanal |

### Fase M · Mejoras en paralelo (no exponen la idea)

| # | Tarea | Quién | Origen |
|---|---|---|---|
| M1 | Explicaciones propias para los 1.530 distractores de `GENPRO` | Claude o Mistral | Informe de calidad §2 |
| M2 | Migración con `CHECK` de dominio en `push_suscripciones.endpoint` y registro en `auditoria` de cambios de rol, plan y baneos | Mistral (la dueña la aplica) | OWASP A09 y A10 |
| M3 | Avisar cuando no se puede guardar el progreso, y al recargar en mitad de una lección | Claude | Simulaciones |
| M4 | Fijar la versión de `supabase-js` en `enviar-push` y poner SRI al respaldo de la CDN | Claude (el despliegue lo autoriza la dueña) | OWASP A06 y A08 |
| M5 | Carga asíncrona del banco (rendimiento ≥ 90 estable) | Claude | Después del piloto |
| M6 | Quitar `'unsafe-inline'` de la CSP | Claude | Después del piloto |

### Reglas que no cambian

- Cada cambio va con la batería completa: `npm test` (que ya incluye las vulnerabilidades) y la
  E2E.
- Ningún agente aplica SQL en producción.
- Nada se publica ni se muestra fuera del equipo antes de cerrar L1–L3.
