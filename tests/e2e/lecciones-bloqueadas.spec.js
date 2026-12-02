import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('el camino muestra solo la primera lección bloqueada y resume las demás', async ({ page }) => {
  await createLocalAccount(page, 'E2E bloqueadas')
  await page.evaluate(() => { S.tab = 'camino'; S.area = 'Matemáticas'; S.etapa = 0; render() })
  await expect(page.locator('.rs91p .node.lk')).toHaveCount(2)
  const resumen = page.locator('[data-rs98res]')
  await expect(resumen).toContainText('lecciones bloqueadas más')
  const ocultas = Number(await resumen.getAttribute('data-rs98res'))
  expect(ocultas).toBeGreaterThan(1)
})
