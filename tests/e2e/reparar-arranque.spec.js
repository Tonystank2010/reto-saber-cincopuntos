import { test, expect } from '@playwright/test'

// v137: si la app instalada se queda en la pantalla de carga, a los 12 s aparece el boton «Reparar»,
// que borra la copia guardada (service worker y cache) y vuelve a abrir sin tocar el progreso.
test('si el arranque se atasca aparece Reparar y vuelve a abrir sin borrar el progreso', async ({ page }) => {
  let atascar = true
  await page.route('**/juego/banco-rs68.js', route => { if (!atascar) return route.continue() })
  await page.addInitScript(() => { try { if (!localStorage.getItem('rs-prueba')) localStorage.setItem('rs-prueba', 'progreso') } catch (e) {} })
  await page.goto('/juego/Reto-Saber.html', { waitUntil: 'commit' })
  await expect(page.locator('#rs-reparar')).toBeVisible({ timeout: 20000 })
  await expect(page.locator('#rs-reparar')).toContainText('no terminó de abrir')
  atascar = false
  await page.unroute('**/juego/banco-rs68.js')
  await page.locator('#rs-reparar button').click()
  await page.waitForURL(/\?r=\d+/, { timeout: 15000 })
  await page.waitForFunction(() => { try { return typeof S !== 'undefined' && !!S.view } catch (e) { return false } }, null, { timeout: 20000 })
  expect(await page.evaluate(() => localStorage.getItem('rs-prueba'))).toBe('progreso')
})
