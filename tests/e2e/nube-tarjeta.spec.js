import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('Perfil › Ajustes actualiza la tarjeta cuando llega la sesión de nube', async ({ page }) => {
  await page.addInitScript(() => {
    let api
    window.__rs27Uid = null
    Object.defineProperty(window, 'RS27', {
      configurable: true,
      get: () => api,
      set: value => {
        api = value
        api.estado = () => ({ uid: window.__rs27Uid, configurado: true })
      }
    })
  })

  await createLocalAccount(page, 'E2E nube tarjeta')
  await page.locator('nav button[data-a="tab"][data-v="perfil"]').click()
  await page.locator('button[data-a="ptab"][data-v="ajus"]').click()

  const tarjeta = page.locator('[data-v28]')
  await expect(tarjeta).toContainText('Sin sesión en la nube')

  await page.evaluate(() => {
    window.__rs27ChangedAt = performance.now()
    window.__rs27Uid = 'e2e-cloud-user'
  })
  await expect(tarjeta).toContainText('Conectado a la nube', { timeout: 2900 })
  const elapsed = await page.evaluate(() => performance.now() - window.__rs27ChangedAt)
  expect(elapsed).toBeLessThan(3000)
})
