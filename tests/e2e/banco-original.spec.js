import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('Repaso ofrece el banco 5puntos y arranca 10 preguntas del examen y área elegidos', async ({ page }) => {
  await createLocalAccount(page, 'E2E banco original')
  await page.locator('nav button[data-a="tab"][data-v="repaso"]').click()

  const tarjeta = page.locator('[data-rs97="1"]')
  await expect(tarjeta).toContainText('Banco 5puntos')
  await expect(page.locator('body')).not.toContainText('Material oficial')

  await tarjeta.locator('button[data-a="rs97e"][data-v="Saber TyT"]').click()
  await expect(page.locator('[data-rs97="1"] button[data-a="rs97e"][data-v="Saber TyT"]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('[data-rs97="1"] button[data-a="rs97p"][data-v="Inglés"]').click()

  await expect.poll(() => page.evaluate(() => !!(window.RS97 && window.RS97.datos() && window.RS97.datos().length))).toBe(true)
  await expect.poll(() => page.evaluate(() => (S.L && S.L.bo && S.L.qs.length) || 0)).toBe(10)
  const areas = await page.evaluate(() => [...new Set(S.L.qs.map(q => q.area))])
  expect(areas).toEqual(['Inglés'])
  const ids = await page.evaluate(() => S.L.qs.map(q => q.id))
  expect(ids.every(id => id.startsWith('bo97-TYT-IN-'))).toBe(true)
})
