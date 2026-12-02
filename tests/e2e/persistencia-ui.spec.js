import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('Perfil › Ajustes permanece seleccionado al refrescar', async ({ page }) => {
  await createLocalAccount(page, 'E2E ajustes')
  await page.locator('nav button[data-a="tab"][data-v="perfil"]').click()
  await page.locator('button[data-a="ptab"][data-v="ajus"]').click()
  await expect(page.locator('button[data-a="ptab"][data-v="ajus"]')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('retosaber.ui') || '{}').ptab)).toBe('ajus')

  await page.reload()
  await page.waitForFunction(() => {
    try { return S.view === 'app' } catch (error) { return false }
  }, null, { timeout: 15000 })
  await expect(page.locator('nav button.on[data-a="tab"][data-v="perfil"]')).toBeVisible()
  await expect(page.locator('button[data-a="ptab"][data-v="ajus"]')).toHaveAttribute('aria-pressed', 'true')
})

test('el área elegida permanece seleccionada al refrescar', async ({ page }) => {
  await createLocalAccount(page, 'E2E area')
  await page.locator('nav button[data-a="tab"][data-v="camino"]').click()
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await page.locator('.rs77mapa button[data-a="area"][data-v="Lectura Crítica"]').click()
  await expect(page.locator('.rs88bt b')).toContainText('Lectura Crítica')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('retosaber.ui') || '{}').area)).toBe('Lectura Crítica')

  await page.reload()
  await page.waitForFunction(() => {
    try { return S.view === 'app' } catch (error) { return false }
  }, null, { timeout: 15000 })
  await expect.poll(() => page.evaluate(() => S.area)).toBe('Lectura Crítica')
  await expect(page.locator('.rs88bt b')).toContainText('Lectura Crítica')
})
