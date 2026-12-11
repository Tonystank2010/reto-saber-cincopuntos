import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v112 (11-dic): con Saber 11 no aparece la pestana Carreras (es de Saber Pro y TyT);
// el desarrollador ve todas las pestanas.
test('Carreras: oculta con Saber 11, visible con Saber Pro y para el desarrollador', async ({ page }) => {
  await createLocalAccount(page, 'E2E carreras')
  const car = page.locator('nav button[data-a="tab"][data-v="carreras"]')
  expect(await page.evaluate(() => U().examen)).toBe('Saber 11')
  await expect(car).toHaveCount(0)
  await page.evaluate(() => { S.tab = 'carreras'; render() })
  expect(await page.evaluate(() => S.tab)).toBe('camino')

  await page.evaluate(() => { U().examen = 'Saber Pro'; save(); render() })
  await expect(car).toHaveCount(1)

  await page.evaluate(() => { U().examen = 'Saber 11'; RS27.sesion = () => 'uid'; RS79.plan = 'desarrollador'; render() })
  await expect(car).toHaveCount(1)
})

test('el desarrollador ve las tres pruebas en el camino aunque eligio Saber 11', async ({ page }) => {
  await createLocalAccount(page, 'E2E dev pruebas')
  await page.evaluate(() => { S.tab = 'camino'; render() })
  const n0 = await page.evaluate(() => rsExamFijo())
  expect(n0).toBe('Saber 11')
  await page.evaluate(() => { RS27.sesion = () => 'uid'; RS79.plan = 'desarrollador'; render() })
  expect(await page.evaluate(() => rsExamFijo())).toBe(null)
  for (const ex of ['Saber 11', 'Saber Pro', 'Saber TyT']) await expect(page.locator(`[data-a="exam"][data-v="${ex}"]`).first()).toBeVisible()
})
