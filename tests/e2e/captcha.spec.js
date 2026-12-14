import { test, expect } from '@playwright/test'

// v145: el captcha (Turnstile) esta apagado por defecto y, si hay clave de sitio, entrega el token. Nunca se llama al servicio real.
test('sin clave de sitio el captcha no hace nada', async ({ page }) => {
  await page.goto('/juego/Reto-Saber.html')
  const t = await page.evaluate(() => window.rsCaptcha())
  expect(t).toBe('')
  await expect(page.locator('#rs-captcha')).toHaveCount(0)
})

test('con clave de sitio muestra la verificacion y devuelve el token', async ({ page }) => {
  await page.addInitScript(() => {
    window.RS_TURNSTILE = 'clave-publica-de-prueba'
    window.turnstile = { render: (sel, o) => { setTimeout(() => o.callback('token-prueba'), 50); return 'w1' } }
  })
  await page.goto('/juego/Reto-Saber.html')
  const t = await page.evaluate(() => window.rsCaptcha())
  expect(t).toBe('token-prueba')
  await expect(page.locator('#rs-captcha')).toHaveCount(0)
})
