import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v104 (11-dic): la grafica de "Tu rendimiento" muestra los 7 dias de la semana y cambia a mes.
test('rendimiento: Dias (7), Semana (4) y Mes (12) con Hoy marcado', async ({ page }) => {
  await createLocalAccount(page, 'E2E rendimiento')
  await page.evaluate(() => {
    const u = U(); const f = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10)
    u.rd = { [f(0)]: [12, 15], [f(2)]: [5, 10], [f(10)]: [3, 4] }; save(); S.tab = 'repaso'; render()
  })
  const card = page.locator('[data-ns=rend]')
  await expect(card.locator('.ns-num span')).toHaveCount(7)
  await expect(card.locator('.ns-ejes span').last()).toHaveText('Hoy')
  await expect(card.locator('.ns-ejes')).not.toContainText('-1s')
  await expect(card).toContainText('Total: 25 respuestas')
  await card.locator('.ns-num span').last().click()
  await expect(card.locator('.ns-det')).toContainText('15 respuestas, 12 correctas')
  await expect(card.locator('[data-a="nsrv"]')).toHaveText(['Días', 'Semana', 'Mes'])
  await card.locator('[data-a="nsrv"][data-v="semana"]').click()
  const card2 = page.locator('[data-ns=rend]')
  await expect(card2.locator('.ns-num span')).toHaveCount(4)
  await expect(card2.locator('.ns-ejes span').last()).toHaveText('Esta semana')
  await expect(card2).toContainText('Total: 29 respuestas')
  await expect(card2.locator('[data-v="semana"]')).toHaveAttribute('aria-pressed', 'true')
  await card2.locator('[data-a="nsrv"][data-v="mes"]').click()
  const card3 = page.locator('[data-ns=rend]')
  await expect(card3.locator('.ns-num span')).toHaveCount(12)
  await expect(card3).toContainText('últimos 12 meses')
})

test('cada respuesta suma al conteo del dia', async ({ page }) => {
  await createLocalAccount(page, 'E2E conteo dia')
  const r = await page.evaluate(() => { const q = BANK[0]; S.L = { sel: q.respuesta }; est(q, true); S.L = { sel: 'X' }; est(q, false); S.L = null; return U().rd[new Date().toISOString().slice(0, 10)] })
  expect(r).toEqual([1, 2])
})
