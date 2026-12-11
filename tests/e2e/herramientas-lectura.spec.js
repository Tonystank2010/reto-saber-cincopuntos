import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v105 (11-dic): mas herramientas traidas de la beta.
test('toca la evidencia: exige respuesta y frase, y cuenta los aciertos completos', async ({ page }) => {
  await createLocalAccount(page, 'E2E evidencia')
  await page.evaluate(() => { S.tab = 'camino'; render() })
  await page.locator('[data-a="rhev"]').click()
  const ok = page.locator('[data-rh-ok]')
  await expect(ok).toBeDisabled()
  const T = await page.evaluate(() => RSHERR.TEXTOS[0])
  await page.locator(`[data-rh-op="${T.r}"]`).click()
  await expect(ok).toBeDisabled()
  await page.locator(`[data-rh-fr="${T.ev}"]`).click()
  await page.locator('[data-rh-ok]').click()
  await expect(page.locator('.rh-modal')).toContainText('¡y encontraste la evidencia!')
  await expect(page.locator('.rh-frase.ev')).toHaveCount(1)
  expect(await page.evaluate(() => U().evid)).toEqual({ ok: 1, hechos: 1 })
  await page.locator('[data-rh-sig]').click()
  await expect(page.locator('.rh-modal')).toContainText('Texto 2 de 5')
})

test('pregunta al reves: 5 rondas con la respuesta y cuatro enunciados', async ({ page }) => {
  await createLocalAccount(page, 'E2E reves')
  await page.evaluate(() => { S.tab = 'camino'; render() })
  await page.locator('[data-a="rhrev"]').click()
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('.rh-modal .rh-op')).toHaveCount(4)
    await page.locator('.rh-modal .rh-op').first().click()
    await page.locator('[data-rh-sig]').click()
  }
  await expect(page.locator('.rh-modal h2')).toContainText('de 5')
  expect(await page.evaluate(() => U().rev2.rondas)).toBe(1)
})

test('escritura guiada: cuenta palabras, lista de chequeo y guarda el texto', async ({ page }) => {
  await createLocalAccount(page, 'E2E escritura')
  await page.evaluate(() => { S.tab = 'camino'; render() })
  await page.locator('[data-a="rhesc"]').click()
  await page.locator('[data-rh-tx]').fill('uno dos tres')
  await expect(page.locator('[data-rh-pal]')).toContainText('3 palabras · te faltan 147')
  await page.locator('[data-rh-ch="0"]').check()
  await expect(page.locator('[data-rh-res]')).toContainText('Lista: 1 de 6')
  expect(await page.evaluate(() => U().esc[0])).toEqual({ t: 'uno dos tres', c: [0] })
})

test('plan semanal en el Camino y causa del error en la leccion y en Repaso', async ({ page }) => {
  await createLocalAccount(page, 'E2E plan')
  const f = await page.evaluate(() => { const d = new Date(Date.now() + 30 * 864e5); return d.toISOString().slice(0, 10) })
  await page.evaluate(fx => { U().fex = fx; S.tab = 'camino'; render() }, f)
  await expect(page.locator('[data-rhplan]')).toContainText('Meta de esta semana')
  await expect(page.locator('[data-rhplan] .rh-plan li').first()).toBeVisible()
  await page.evaluate(() => { S.area = 'Matemáticas'; S.etapa = 0; render() })
  await page.locator('button[data-a="les"].dot').first().click()
  const ini = page.locator('button[data-a="ini"]')
  if (await ini.count()) await ini.first().click()
  const mal = await page.evaluate(() => { const q = S.L.qs[S.L.i]; return q.opciones.map(o => o.id).find(x => x !== q.respuesta) })
  await page.locator(`button.opt[data-v="${mal}"]`).click()
  await page.locator('button[data-a="go"]').click()
  await page.locator('[data-rhc="rapido"]').click()
  await expect(page.locator('[data-rhcausa]')).toContainText('Anotado: Leí muy rápido')
  const ra = await page.evaluate(() => Object.values(U().ra).reduce((s, a) => s + a[0], 0))
  expect(ra).toBe(1)
  await page.evaluate(() => { S.L = null; S.tab = 'repaso'; render() })
  await expect(page.locator('[data-rherr]')).toContainText('Tu error más común: leí muy rápido')
})
