import { test, expect } from '@playwright/test'

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
})

test('la raíz redirige al juego desde un dispositivo móvil', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => new URL(page.url()).pathname).toBe('/juego/Reto-Saber.html')
  await expect(page).toHaveTitle(/Reto 5aber/)
})
