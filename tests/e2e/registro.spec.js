import { test, expect } from '@playwright/test'
import { llenarRegistroV102 } from './local-account.js'

// v100 (4-dic): registro claro. Si algo falta se marca el campo sin borrar lo escrito,
// se sugiere el correo bien escrito y la contrasena pide 8 caracteres, letra y numero.
test('el registro marca los errores sin borrar lo escrito y sugiere el correo', async ({ page }) => {
  const errores = []
  page.on('pageerror', e => errores.push(e.message))
  await page.goto('/juego/Reto-Saber.html')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1200) /* v136: el service worker ya no retrasa networkidle; se espera el primer repintado de arranque */
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await page.locator('#nm').fill('Ana Prueba')
  await page.locator('#em').fill('ana.prueba@gmial.com')
  await page.locator('#pw').fill('abc')
  await page.locator('button[data-a="new"]').click()

  await expect(page.locator('#pw')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#nm')).toHaveValue('Ana Prueba')
  await expect(page.locator('#em')).toHaveValue('ana.prueba@gmial.com')
  await expect(page.locator('#pw')).toHaveValue('abc')
  await expect(page.locator('#rs100pw')).toContainText('Al menos 8 caracteres')

  await page.locator('[data-a="rs100sg"]').click()
  await expect(page.locator('#em')).toHaveValue('ana.prueba@gmail.com')

  await page.locator('#pw').fill('Clave123')
  await llenarRegistroV102(page)
  await page.locator('#cn').check()
  await page.locator('button[data-a="new"]').click()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } })
  expect(await page.evaluate(() => DB.cur)).toBe('ana.prueba@gmail.com')
  expect(errores).toEqual([])
})

test('el nombre de usuario no puede ser un correo y el texto de aceptacion se lee en un bloque', async ({ page }) => {
  await page.goto('/juego/Reto-Saber.html')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1200) /* v136: el service worker ya no retrasa networkidle; se espera el primer repintado de arranque */
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await page.locator('#nm').fill('ana@correo.com')
  await page.locator('#em').fill('ana@correo.com')
  await page.locator('#pw').fill('Clave123')
  await page.locator('button[data-a="new"]').click()
  await expect(page.locator('#rs100nm')).toContainText('No uses tu correo')
  await expect(page.locator('#nm')).toBeFocused()
  const hijos = await page.evaluate(() => document.getElementById('cn').closest('label').children.length)
  expect(hijos).toBe(2)
})

test('con nube, la pantalla de entrar ofrece recuperar la contrasena', async ({ page }) => {
  // El servidor de pruebas quita la nube; aqui se simula una configurada (sin salir a internet).
  await page.route('**/*.supabase.co/**', ruta => ruta.abort())
  await page.addInitScript(() => {
    Object.defineProperty(window, 'RS_NUBE', { configurable: false, get: () => ({ url: 'https://prueba.supabase.co', clave: 'sb_publishable_prueba' }), set: () => {} })
  })
  await page.goto('/juego/Reto-Saber.html')
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1200) /* v136: el service worker ya no retrasa networkidle; se espera el primer repintado de arranque */
  await expect(page.locator('#rs100olv')).toBeVisible()
  await page.locator('#rs100olv').click()
  await expect(page.locator('#rs100olvm')).toContainText('Escribe arriba el correo')
})
