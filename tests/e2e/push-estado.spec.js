import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v98: al refrescar, el botón de notificaciones refleja la suscripción real del navegador.
test('las notificaciones siguen activadas al refrescar y se elige la frecuencia', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' })
    if (window.PushManager) {
      PushManager.prototype.getSubscription = async function () {
        return { endpoint: 'https://push.example/e2e', options: {}, toJSON: () => ({ endpoint: 'https://push.example/e2e', keys: {} }), unsubscribe: async () => true }
      }
    }
  })
  await createLocalAccount(page, 'E2E push estado')
  const irAjustes = () => page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'prog'; render() })
  await irAjustes()
  const tarjeta = page.locator('[data-rs68="push"]')
  await expect(tarjeta.locator('button[data-a="pushoff"]')).toBeVisible()

  await page.reload()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } })
  await irAjustes()
  await expect(tarjeta.locator('button[data-a="pushoff"]')).toBeVisible()
  await expect(tarjeta).toContainText('Activadas en este dispositivo')

  await tarjeta.locator('button[data-a="pushf"][data-v="pocas"]').click()
  await expect(tarjeta.locator('button[data-a="pushf"][data-v="pocas"]')).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => U().pf)).toBe('pocas')
})
