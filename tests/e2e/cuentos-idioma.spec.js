import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('Lectura Crítica ofrece el cuento en español e Inglés lo ofrece en inglés', async ({ page }) => {
  await createLocalAccount(page, 'E2E cuentos idioma')
  // v102: el primer cuento se abre al superar la lección 3 de la etapa
  await page.evaluate(() => { const u = U(); for (const a of ['Lectura Crítica', 'Inglés']) for (let i = 0; i < 3; i++) u.done[a + '|L|' + i] = 2; save() })

  await page.locator('nav button[data-a="tab"][data-v="camino"]').click()
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await page.getByRole('button', { name: /^Lectura Crítica:/ }).click()
  await page.locator('button[data-a="ro"][data-v$="|es"]:not([disabled])').first().click()
  await expect(page.locator('.card[lang="es"]')).toBeVisible()
  await expect(page.locator('#st')).toContainText('biblioteca abría')

  await page.locator('button[data-a="home"]').click()
  await page.locator('nav button[data-a="tab"][data-v="camino"]').click()
  const volverAlMapa = page.locator('button[data-a="back"]')
  if (await volverAlMapa.count()) await volverAlMapa.first().click()
  await page.getByRole('button', { name: /^Inglés:/ }).click()
  await page.locator('button[data-a="ro"][data-v$="|en"]:not([disabled])').first().click()
  await expect(page.locator('.card[lang="en"]')).toBeVisible()
  await expect(page.locator('#st')).toContainText(/the library opened/i)
})
