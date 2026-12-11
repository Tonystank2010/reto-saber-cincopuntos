import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v107 (11-dic): el baneo bloquea el juego completo hasta su fecha de fin, aun sin internet.
test('cuenta suspendida: pantalla de bloqueo con fecha, se levanta sola al vencer', async ({ page }) => {
  await createLocalAccount(page, 'E2E baneo')
  await page.evaluate(() => { U().ban = { h: new Date(Date.now() + 3 * 864e5).toISOString(), m: 'Suspensión de 3 días' }; save(); render() })
  const b = page.locator('[data-ban]')
  await expect(b).toContainText('Tu cuenta está suspendida')
  await expect(b).toContainText('Podrás volver a jugar el')
  await expect(b).toContainText('Motivo: Suspensión de 3 días')
  await expect(page.locator('nav')).toHaveCount(0)
  // intentar abrir otra pestaña o una leccion no sirve
  await page.evaluate(() => { S.tab = 'liga'; render() })
  await expect(b).toBeVisible()
  // al vencer la fecha vuelve el juego
  await page.evaluate(() => { U().ban.h = new Date(Date.now() - 1000).toISOString(); render() })
  await expect(page.locator('[data-ban]')).toHaveCount(0)
  await expect(page.locator('nav')).toBeVisible()
})

test('llave revocada: acceso retirado sin fecha, se puede cerrar sesion', async ({ page }) => {
  await createLocalAccount(page, 'E2E llave revocada')
  await page.evaluate(() => { U().ban = { h: null, m: 'Llave revocada' }; save(); render() })
  await expect(page.locator('[data-ban]')).toContainText('Tu acceso fue retirado')
  await page.reload()
  await expect(page.locator('[data-ban]')).toContainText('Tu acceso fue retirado')
  await page.locator('[data-ban] button[data-a="out"]').click()
  await expect(page.locator('[data-ban]')).toHaveCount(0)
})
