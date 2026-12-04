import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// T7: la frecuencia de avisos elegida en Perfil se conserva al recargar la página.
test('«Solo si mi racha está en peligro» sigue elegida al recargar', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' })
    if (window.PushManager) {
      PushManager.prototype.getSubscription = async function () {
        return { endpoint: 'https://push.example/e2e-frecuencia', options: {}, toJSON: () => ({ endpoint: 'https://push.example/e2e-frecuencia', keys: {} }), unsubscribe: async () => true }
      }
    }
  })
  await createLocalAccount(page, 'E2E frecuencia avisos')
  const irAjustes = () => page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'prog'; render() })
  const tarjeta = page.locator('[data-rs68="push"]')
  const pocas = tarjeta.locator('button[data-a="pushf"][data-v="pocas"]')
  const normal = tarjeta.locator('button[data-a="pushf"][data-v="normal"]')

  await irAjustes()
  await expect(pocas).toBeVisible()
  await pocas.click()
  await expect(pocas).toHaveAttribute('aria-pressed', 'true')
  await expect(normal).toHaveAttribute('aria-pressed', 'false')

  await page.reload()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } }, null, { timeout: 15000 })
  await irAjustes()
  await expect(pocas).toHaveAttribute('aria-pressed', 'true')
  await expect(normal).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => U().pf)).toBe('pocas')
})
