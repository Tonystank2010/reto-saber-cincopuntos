import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v106 (11-dic): la duena eligio el boceto B (tarjeta de resultados) para el final de leccion.
test('final de leccion: anillo de aciertos, una casilla por pregunta, cronometro y consejo', async ({ page }) => {
  await createLocalAccount(page, 'E2E fin leccion')
  await page.evaluate(() => { S.tab = 'camino'; S.area = 'Matemáticas'; S.etapa = 0; render() })
  await page.locator('button[data-a="les"].dot').first().click()
  const ini = page.locator('button[data-a="ini"]')
  if (await ini.count()) await ini.first().click()
  for (let i = 0; i < 5; i++) {
    const v = await page.evaluate(i => { const q = S.L.qs[S.L.i]; return i === 2 ? q.opciones.map(o => o.id).find(x => x !== q.respuesta) : q.respuesta }, i)
    await page.locator(`button.opt[data-v="${v}"]`).click()
    await page.locator('button[data-a="go"]').click()
    await page.locator('button[data-a="go"]').click()
  }
  const fin = page.locator('[data-finb]')
  await expect(fin).toContainText('¡Superada!')
  await expect(fin.locator('.fb-ring')).toHaveAttribute('aria-label', '80 por ciento de aciertos')
  expect(await fin.locator('.fb-q').evaluateAll(els => els.map(e => e.className.replace('fb-q ', '')))).toEqual(['ok', 'ok', 'no', 'ok', 'ok'])
  await expect(fin).toContainText('La 3 era de')
  await expect(fin).toContainText('queda en tu Repaso')
  await expect(fin).toContainText('Para la tercera estrella')
  await expect(fin).toContainText('Acierta las 5. Te faltó una.')
  await expect(fin).toContainText('Estrellas por aciertos: 2')
  await page.locator('[data-finb] button[data-a="home"]').click()
  await expect(page.locator('[data-finb]')).toHaveCount(0)
})
