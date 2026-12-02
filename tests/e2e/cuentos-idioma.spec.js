import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('Lectura Crítica ofrece el cuento en español e Inglés lo ofrece en inglés', async ({ page }) => {
  await createLocalAccount(page, 'E2E cuentos idioma')

  await page.locator('nav button[data-a="tab"][data-v="camino"]').click()
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await page.getByRole('button', { name: /^Lectura Crítica:/ }).click()
  await page.locator('button[data-a="ro"][data-v$="|es"]').first().click()
  await expect(page.locator('.card[lang="es"]')).toBeVisible()
  await expect(page.locator('#st')).toContainText('biblioteca abría')

  await page.locator('button[data-a="home"]').click()
  await page.locator('nav button[data-a="tab"][data-v="camino"]').click()
  const volverAlMapa = page.locator('button[data-a="back"]')
  if (await volverAlMapa.count()) await volverAlMapa.first().click()
  await page.getByRole('button', { name: /^Inglés:/ }).click()
  await page.locator('button[data-a="ro"][data-v$="|en"]').first().click()
  await expect(page.locator('.card[lang="en"]')).toBeVisible()
  await expect(page.locator('#st')).toContainText(/the library opened/i)
})
