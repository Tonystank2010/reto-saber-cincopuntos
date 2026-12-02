import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
})

test('el simulacro oficial no abre su bloque desde un celular', async ({ page }) => {
  await createLocalAccount(page, 'E2E simulacro movil')
  await page.locator('nav button[data-a="tab"][data-v="camino"]').click()
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()

  const aviso = page.locator('[data-rs76sm="1"]')
  await expect(aviso).toContainText('Disponible solo en computador')
  await expect.poll(() => page.evaluate(() => typeof A.simb)).toBe('function')

  const dialogs = []
  page.on('dialog', async dialog => {
    dialogs.push(dialog.message())
    await dialog.dismiss()
  })
  await page.evaluate(() => A.simb())

  expect(dialogs.some(message => message.includes('solo se puede rendir desde un computador'))).toBe(true)
  await expect.poll(() => page.evaluate(() => !S.L || S.L.kind !== 'sim')).toBe(true)
  await expect(aviso).toContainText('Disponible solo en computador')
})
