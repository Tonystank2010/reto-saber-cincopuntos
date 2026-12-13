import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// 13-dic: el boton "Pedir otra explicacion" llama a /api/nemotron con la sesion de la nube.
// El servidor y la nube se simulan; no se gasta ninguna llamada real.
async function hastaLaRetroalimentacion (page) {
  await createLocalAccount(page, 'E2E explicacion ia')
  await page.evaluate(() => { S.tab = 'camino'; S.area = 'Matemáticas'; S.etapa = 0; render() })
  await page.locator('button[data-a="les"].dot').first().click()
  const ini = page.locator('button[data-a="ini"]')
  if (await ini.count()) await ini.first().click()
  const v = await page.evaluate(() => S.L.qs[S.L.i].respuesta)
  await page.locator(`button.opt[data-v="${v}"]`).click()
  await page.locator('button[data-a="go"]').click()
  await expect(page.locator('#rs-ai-respuesta')).toBeAttached()
}

test('explicacion con IA: envia la sesion de la nube y muestra la respuesta', async ({ page }) => {
  await hastaLaRetroalimentacion(page)
  await page.evaluate(() => { window.RS27 = window.RS27 || {}; window.RS27.cliente = () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 'token-de-prueba' } } }) } }) })
  let cabecera = ''
  await page.route('**/api/nemotron', async route => {
    cabecera = route.request().headers().authorization || ''
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ respuesta: 'Explicacion de prueba.' }) })
  })
  await page.locator('button[data-a="nemotron"]').click()
  await expect(page.locator('#rs-ai-respuesta')).toContainText('Explicacion de prueba.')
  expect(cabecera).toBe('Bearer token-de-prueba')
})

test('explicacion con IA: sin cuenta en la nube avisa en espanol y no revienta', async ({ page }) => {
  await hastaLaRetroalimentacion(page)
  await page.evaluate(() => { if (window.RS27) window.RS27.cliente = () => null })
  await page.locator('button[data-a="nemotron"]').click()
  await expect(page.locator('#rs-ai-respuesta')).toContainText('Inicia sesión con una cuenta conectada')
  await expect(page.locator('#rs-ai-respuesta')).not.toContainText('is not defined')
})
