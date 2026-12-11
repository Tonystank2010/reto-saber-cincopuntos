import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v109 (11-dic): la tarjeta «Descargar el juego» solo la ve el desarrollador.
test('la tarjeta de descargar el juego solo aparece para el desarrollador', async ({ page }) => {
  await createLocalAccount(page, 'E2E descarga')
  await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'ajus'; render() })
  await expect(page.getByText('Copia de seguridad de mi cuenta')).toBeVisible()
  await expect(page.locator('[data-v25]')).toHaveCount(0)
  await page.evaluate(() => { window.rsEsDev = () => true; render() })
  await expect(page.locator('[data-v25]')).toHaveCount(1)
  await page.evaluate(() => { window.rsEsDev = () => false; render() })
  await expect(page.locator('[data-v25]')).toHaveCount(0)
})
