import { test, expect } from '@playwright/test'

// v120 (11-dic): ideas nuevas de la beta: Reto relampago, Tarjetas de estudio y Misiones del dia.
async function abrirBeta(page) {
  await page.goto('/juego/beta.html')
  await page.waitForLoadState('networkidle')
  await page.waitForFunction(() => window.RSBETA)
}

test('beta: reto relampago, tarjetas y misiones funcionan y suman al album', async ({ page }) => {
  await abrirBeta(page)
  // Reto relampago: contestar las 8
  await page.evaluate(() => RSBETA.abrir('rel'))
  await page.locator('[data-bt-ini]').click()
  for (let i = 0; i < 8; i++) {
    await page.locator('.bt-modal .bt-op').first().click()
    await page.locator('[data-bt-sig]').click()
  }
  await expect(page.locator('.bt-modal h2')).toContainText('puntos')
  const d1 = await page.evaluate(() => RSBETA.datos())
  expect(d1.rel.mejor).toBeGreaterThanOrEqual(0)

  // Tarjetas: voltear, marcar una para repasar y otra como sabida
  await page.locator('.bt-modal [data-bt-x]').click()
  await page.evaluate(() => RSBETA.abrir('fc'))
  await page.locator('[data-bt-ini]').click()
  await page.locator('[data-bt-volt]').click()
  await expect(page.locator('.bt-modal')).toContainText('Respuesta:')
  await page.locator('[data-bt-rep]').click()
  await page.locator('[data-bt-volt]').click()
  await page.locator('[data-bt-sabia]').click()
  const d2 = await page.evaluate(() => RSBETA.datos())
  expect(Object.keys(d2.fc.rep)).toHaveLength(1)

  // Misiones: la del reto relampago quedo cumplida y dio 5 aciertos al album
  await page.locator('.bt-modal [data-bt-x]').click()
  await page.evaluate(() => RSBETA.abrir('mis'))
  await expect(page.locator('.bt-modal')).toContainText('Misiones del día')
  const m = await page.evaluate(() => RSBETA.datos().mis.m)
  expect(m).toHaveLength(3)
  expect(m.find(x => x.k === 'rel').hecha).toBe(1)
  expect(await page.evaluate(() => RSBETA.datos().aciertos)).toBeGreaterThanOrEqual(5)
})
