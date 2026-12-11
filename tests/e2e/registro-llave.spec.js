import { test, expect } from '@playwright/test'

// v102 (11-dic): el registro pide prueba, llave de acceso, curso y edad; si es menor, el correo
// del acudiente. La llave se comprueba en el servidor antes de crear la cuenta.
async function abrir(page, respuestaLlave) {
  // el servidor E2E deja el juego sin nube; aqui se simula una nube de prueba (nunca la real)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'RS_NUBE', { configurable: true, value: { url: 'https://prueba-e2e.supabase.co', clave: 'test-key' } })
  })
  await page.route('**/rest/v1/rpc/rs_llave_valida', r => r.fulfill({ status: 200, contentType: 'application/json', body: respuestaLlave }))
  await page.goto('/juego/Reto-Saber.html')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await page.locator('#nm').waitFor()
}
async function llenar(page, { llave = 'RS-PRUE-BA00-0000', edad = 'may', acu = '' } = {}) {
  await page.locator('input[name="rsex"][value="Saber Pro"]').check()
  await page.locator('#llave').fill(llave)
  await page.locator('#nm').fill('Leo Prueba')
  await page.locator('#em').fill('leo.prueba@reto.test')
  await page.locator('#pw').fill('Clave123')
  await page.locator('#gr').selectOption('Universitario')
  await page.locator(`input[name="rsedad"][value="${edad}"]`).check()
  if (acu) await page.locator('#acu').fill(acu)
  await page.locator('#cn').check()
}
const enApp = page => page.evaluate(() => { try { return S.view === 'app' } catch (e) { return false } })

test('sin una llave que sirva no se crea la cuenta', async ({ page }) => {
  await abrir(page, 'false')
  await llenar(page)
  await page.locator('button[data-a="new"]').click()
  await expect(page.locator('#rs102err')).toContainText('llave de acceso no sirve')
  expect(await enApp(page)).toBe(false)
  await expect(page.locator('#llave')).toHaveValue('RS-PRUE-BA00-0000')
})

test('la llave con formato equivocado se marca antes de ir al servidor', async ({ page }) => {
  let llamadas = 0
  await page.route('**/rest/v1/rpc/rs_llave_valida', r => { llamadas++; return r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }) })
  await abrir(page, 'true')
  await llenar(page, { llave: 'hola' })
  await page.locator('button[data-a="new"]').click()
  await expect(page.locator('#rs102err')).toContainText('RS-XXXX-XXXX-XXXX')
  expect(llamadas).toBe(0)
})

test('un menor de 18 debe escribir el correo de su acudiente', async ({ page }) => {
  await abrir(page, 'true')
  await llenar(page, { edad: 'men' })
  await expect(page.locator('#acu')).toBeVisible()
  await page.locator('button[data-a="new"]').click()
  await expect(page.locator('#rs102err')).toContainText('correo de tu acudiente')
  expect(await enApp(page)).toBe(false)
})

test('con llave valida se crea la cuenta y el registro en la nube lleva llave, prueba y acudiente', async ({ page }) => {
  let cuerpo = null
  await page.route('**/auth/v1/signup**', async r => {
    cuerpo = JSON.parse(r.request().postData() || '{}')
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: { id: '00000000-0000-0000-0000-000000000001', email: 'leo.prueba@reto.test' }, session: null }) })
  })
  await abrir(page, 'true')
  await llenar(page, { edad: 'men', acu: 'mama.leo@reto.test' })
  await page.locator('button[data-a="new"]').click()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } })
  expect(await page.evaluate(() => [U().examen, U().menor, U().acu])).toEqual(['Saber Pro', 1, 'mama.leo@reto.test'])
  await expect.poll(() => cuerpo && cuerpo.data, { timeout: 15000 }).toBeTruthy()
  expect(cuerpo.data).toMatchObject({ llave: 'RS-PRUE-BA00-0000', examen: 'Saber Pro', menor: 'true', acudiente: 'mama.leo@reto.test', grado: 'Universitario' })
})
