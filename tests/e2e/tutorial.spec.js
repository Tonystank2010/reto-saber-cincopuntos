import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v104 (11-dic): tutorial corto por pestana, en linea, que se ve una vez y se puede repetir.
test('tutorial por pestana: sale una vez, avanza, se cierra y se puede volver a ver', async ({ page }) => {
  await createLocalAccount(page, 'E2E tutorial')
  // v112: la pestana Carreras solo existe con Saber Pro o Saber TyT
  await page.evaluate(() => { U().examen = 'Saber Pro'; save(); render() })
  for (const tab of ['camino', 'tienda', 'repaso', 'carreras', 'liga', 'perfil']) {
    await page.evaluate((t) => { S.tab = t; render() }, tab)
    const t = page.locator(`[data-tut="${tab}"]`)
    await expect(t).toHaveCount(1)
    // va justo despues del encabezado de la pestana
    await expect.poll(() => page.evaluate(() => { const b = document.querySelector('#app main > .rs39ban'); return b && b.nextElementSibling && b.nextElementSibling.dataset.tut })).toBe(tab)
  }
  await page.evaluate(() => { S.tab = 'liga'; render() })
  const t = page.locator('[data-tut="liga"]')
  await expect(t).toContainText('1 de 3')
  await t.locator('[data-a="tutm"]').click()
  await expect(page.locator('[data-tut="liga"]')).toContainText('2 de 3')
  await page.locator('[data-tut="liga"] [data-a="tutm"][data-v="liga:1"]').click()
  await page.locator('[data-tut="liga"] [data-a="tutok"]').click()
  await expect(page.locator('[data-tut]')).toHaveCount(0)
  expect(await page.evaluate(() => DB.pref.tut.liga)).toBe(1)
  // no vuelve a salir solo
  await page.evaluate(() => { S.tab = 'camino'; render(); S.tab = 'liga'; render() })
  await expect(page.locator('[data-tut]')).toHaveCount(0)
  // se puede volver a ver
  await page.locator('[data-a="tutver"]').click()
  await expect(page.locator('[data-tut="liga"]')).toContainText('1 de 3')
})
