import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// 13-dic (G7): tres misiones nuevas del dia: cuadernillo, banco 5puntos y 20 respuestas.
test('misiones nuevas: responder suma a "Responde 20 preguntas" y a "Consigue 15 aciertos"', async ({ page }) => {
  await createLocalAccount(page, 'E2E misiones nuevas')
  await page.evaluate(() => { S.tab = 'camino'; S.area = 'Matemáticas'; S.etapa = 0; render() })
  await page.locator('button[data-a="les"].dot').first().click()
  const ini = page.locator('button[data-a="ini"]')
  if (await ini.count()) await ini.first().click()
  const v = await page.evaluate(() => S.L.qs[S.L.i].respuesta)
  await page.locator(`button.opt[data-v="${v}"]`).click()
  await page.locator('button[data-a="go"]').click()
  expect(await page.evaluate(() => U().mis.p.resp)).toBe(1)
  expect(await page.evaluate(() => U().mis.p.ac)).toBe(1)
  expect(await page.evaluate(() => U().mis.p.seg)).toBe(1)
  // una respuesta equivocada reinicia la racha de aciertos seguidos
  await page.locator('button[data-a="go"]').click()
  const mala = await page.evaluate(() => { const q = S.L.qs[S.L.i]; return q.opciones.map(o => o.id).find(x => x !== q.respuesta) })
  await page.locator(`button.opt[data-v="${mala}"]`).click()
  await page.locator('button[data-a="go"]').click()
  expect(await page.evaluate(() => U().mis.p.seg)).toBe(0)
  expect(await page.evaluate(() => U().mis.p.resp)).toBe(2)
})
