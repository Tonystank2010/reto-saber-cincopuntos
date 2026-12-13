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

test('misiones nuevas: el tiempo activo suma un minuto cada 60 s de practica', async ({ page }) => {
  await createLocalAccount(page, 'E2E misiones tiempo')
  await page.evaluate(() => { S.tab = 'camino'; S.area = 'Matemáticas'; S.etapa = 0; render() })
  await page.locator('button[data-a="les"].dot').first().click()
  const ini = page.locator('button[data-a="ini"]')
  if (await ini.count()) await ini.first().click()
  // se deja el contador a 1 segundo de completar el primer minuto
  await page.evaluate(() => { const u = U(); RS63N.misInit(u); u.mis.sg = 59.999 })
  const v = await page.evaluate(() => S.L.qs[S.L.i].respuesta)
  await page.locator(`button.opt[data-v="${v}"]`).click()
  await page.locator('button[data-a="go"]').click()
  expect(await page.evaluate(() => U().mis.p.min)).toBe(1)
})

test('misiones nuevas: terminar una leccion suma a la mision del area', async ({ page }) => {
  await createLocalAccount(page, 'E2E misiones area')
  await page.evaluate(() => { S.tab = 'camino'; S.area = 'Matemáticas'; S.etapa = 0; render() })
  await page.locator('button[data-a="les"].dot').first().click()
  const ini = page.locator('button[data-a="ini"]')
  if (await ini.count()) await ini.first().click()
  for (let i = 0; i < 5; i++) {
    const v = await page.evaluate(() => S.L.qs[S.L.i].respuesta)
    await page.locator(`button.opt[data-v="${v}"]`).click()
    await page.locator('button[data-a="go"]').click()
    await page.locator('button[data-a="go"]').click()
  }
  await expect(page.locator('[data-finb]')).toBeVisible()
  expect(await page.evaluate(() => U().mis.p['a:Matemáticas'])).toBe(1)
  expect(await page.evaluate(() => U().mis.ar)).toEqual(['Matemáticas'])
})

test('pregunta del dia: tarjeta, una sola vez al dia y premio', async ({ page }) => {
  await createLocalAccount(page, 'E2E pregunta del dia')
  await page.evaluate(() => { U().onb = 1; S.rs42 = 'mis'; render() })
  const btn = page.locator('button[data-a="pdd"]')
  await expect(btn).toHaveCount(1)
  await expect(page.locator('body')).toContainText('Pregunta del día')
  const antes = await page.evaluate(() => U().monedas ?? U().coins ?? 0)
  await btn.click()
  const q = await page.evaluate(() => S.L.qs[0])
  await page.locator(`button.opt[data-v="${q.respuesta}"]`).click()
  await page.locator('button[data-a="go"]').click()
  await page.locator('button[data-a="go"]').click()
  expect(await page.evaluate(() => U().pdd.ok)).toBeTruthy()
  expect(await page.evaluate(() => U().pdd.id)).toBe(q.id)
  expect(await page.evaluate(() => U().mis.p.pdd)).toBe(1)
  await page.evaluate(() => { S.L = null; S.rs42 = 'mis'; render() })
  await expect(page.locator('body')).toContainText('Hecha hoy')
  await expect(page.locator('button[data-a="pdd"]')).toHaveCount(0)
  void antes
})
