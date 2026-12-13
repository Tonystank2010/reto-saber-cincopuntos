// 13-dic: presupuesto de rendimiento de la entrada al juego. Si el peso o el
// numero de peticiones sube sin control, la prueba falla. Se mide lo que el
// servidor E2E entrega (sin compresion): en produccion pesa menos.
import { test, expect } from '@playwright/test'

const BYTES_MAX = 3.2e6
const PETICIONES_MAX = 8

test('presupuesto: la entrada al juego no pasa de 3,2 MB ni de 8 peticiones', async ({ page }) => {
  const respuestas = []
  page.on('response', r => respuestas.push(r))

  await page.goto('/juego/Reto-Saber.html', { waitUntil: 'networkidle' })
  // La entrada del juego abre en el registro: esperar a que el formulario este listo.
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).waitFor()

  let bytes = 0
  const detalle = []
  for (const r of respuestas) {
    let n = 0
    try { n = (await r.body()).length } catch {}
    bytes += n
    detalle.push(`${n} ${r.url().split('/').pop()}`)
  }
  console.log(`presupuesto: ${(bytes / 1e6).toFixed(2)} MB en ${respuestas.length} peticiones`)
  console.log(detalle.sort((a, b) => parseInt(b) - parseInt(a)).slice(0, 5).join('\n'))

  expect(bytes, 'peso de la entrada al juego').toBeLessThanOrEqual(BYTES_MAX)
  expect(respuestas.length, 'numero de peticiones').toBeLessThanOrEqual(PETICIONES_MAX)
})
