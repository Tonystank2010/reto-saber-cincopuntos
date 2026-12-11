import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v118 (11-dic): paquetes de monedas con dinero real. Sin pasarela configurada se ven
// los seis paquetes desactivados y nada acredita monedas desde el navegador.
for (const ancho of [320, 1100]) {
  test(`tienda: paquetes de monedas visibles y sin pago activo (${ancho}px)`, async ({ page }) => {
    await createLocalAccount(page, 'E2E pagos ' + ancho)
    await page.setViewportSize({ width: ancho, height: 900 })
    await page.evaluate(() => { S.tab = 'tienda'; render() })
    for (const t of ['Omitir', 'Saltar']) { const b = page.getByRole('button', { name: t }); if (await b.count()) await b.first().click() }
    await page.evaluate(() => { S.tab = 'tienda'; render() })
    const c = page.locator('[data-rs118pg]')
    await expect(c).toBeVisible()
    const b = c.locator('.rs118p')
    await expect(b).toHaveCount(6)
    for (const n of ['100', '500', '1.000', '2.000', '5.000', '10.000']) await expect(c).toContainText(n)
    for (let i = 0; i < 6; i++) await expect(b.nth(i)).toBeDisabled()
    const antes = await page.evaluate(() => (U().xp | 0) + (U().bono | 0) - (U().gasto | 0))
    await page.evaluate(() => A.rs118pagar('500'))
    expect(await page.evaluate(() => (U().xp | 0) + (U().bono | 0) - (U().gasto | 0))).toBe(antes)
    const fuera = await page.evaluate(() => { const r = document.querySelector('[data-rs118pg]').getBoundingClientRect()
      return [...document.querySelectorAll('[data-rs118pg] *')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > r.right + .5 || q.left < r.left - .5) }).length })
    expect(fuera).toBe(0)
  })
}

test('tienda: con pasarela configurada el paquete se habilita y llama a iniciar', async ({ page }) => {
  await createLocalAccount(page, 'E2E pagos on')
  await page.evaluate(() => { window.RS_PAGOS = { activo: true, precios: { 100: 4900, 500: 19900 }, iniciar: n => { window.__pago = n } }; S.tab = 'tienda'; render() })
  await expect(page.locator('.rs118p').nth(1)).toBeEnabled()
  await expect(page.locator('.rs118p').nth(2)).toBeDisabled()
  await page.locator('.rs118p').nth(1).click()
  expect(await page.evaluate(() => window.__pago)).toBe(500)
})
