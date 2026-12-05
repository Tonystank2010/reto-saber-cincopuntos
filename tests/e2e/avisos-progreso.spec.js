import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// M3 (5-dic): avisos cuando el progreso se puede perder.

test('si el navegador no deja guardar, aparece un aviso visible y se quita cuando vuelve el guardado', async ({ page }) => {
  await createLocalAccount(page, 'E2E sin guardar')
  // simular almacenamiento lleno
  await page.evaluate(() => {
    window.__setOrig = Storage.prototype.setItem
    Storage.prototype.setItem = function () { throw new DOMException('lleno', 'QuotaExceededError') }
    save()
  })
  const aviso = page.locator('#rs-sin-guardar[role="alert"]')
  await expect(aviso).toContainText('no deja guardar el progreso')
  // el guardado vuelve: el aviso se va solo
  await page.evaluate(() => { Storage.prototype.setItem = window.__setOrig; save() })
  await expect(aviso).toHaveCount(0)
})

test('recargar a mitad de una lección avisa en qué pregunta iba', async ({ page }) => {
  await createLocalAccount(page, 'E2E recarga leccion')
  const omitir = page.locator('button[data-a="onk"]')
  try { await omitir.first().waitFor({ state: 'visible', timeout: 1500 }); await omitir.first().click() } catch {}
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await page.click('.rs77mapa button[data-a="area"]:not([data-v=""])')
  await page.click('.node.rs67h .dot')
  const ini = page.locator('button[data-a="ini"]')
  try { await ini.first().waitFor({ state: 'visible', timeout: 5000 }); await ini.first().click() } catch {}
  // responder la primera pregunta y pasar a la segunda
  for (let paso = 0; paso < 2; paso++) {
    const go = page.locator('button[data-a="go"]')
    await go.first().waitFor({ state: 'visible', timeout: 8000 })
    if (((await go.first().textContent()) || '').includes('Comprobar')) {
      const resp = await page.evaluate(() => S.L.qs[S.L.i].respuesta)
      await page.keyboard.press(String(resp.charCodeAt(0) - 64))
      await page.waitForTimeout(120)
    }
    await go.first().click()
    await page.waitForTimeout(200)
  }
  expect(await page.evaluate(() => RSM3.viva())).toBe(true)
  // Playwright acepta solo el diálogo de confirmación del navegador
  page.on('dialog', d => d.accept())
  await page.reload()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } }, null, { timeout: 15000 })
  const aviso = page.locator('#rs-leccion-perdida[role="status"]')
  await expect(aviso).toContainText('a mitad de una lección')
  await expect(aviso).toContainText('pregunta 2 de 5')
  await aviso.getByRole('button', { name: 'Entendido' }).click()
  await expect(aviso).toHaveCount(0)
  // una segunda recarga ya no repite el aviso
  await page.reload()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } }, null, { timeout: 15000 })
  await page.waitForTimeout(500)
  await expect(page.locator('#rs-leccion-perdida')).toHaveCount(0)
})
