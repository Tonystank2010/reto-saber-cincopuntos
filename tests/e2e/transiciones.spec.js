import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// 13-dic: las transiciones se animan solo al cambiar de pestana o de pregunta, no en cada repintado.
test('transiciones: cambiar de pestana marca la entrada y un repintado no la repite', async ({ page }) => {
  await createLocalAccount(page, 'E2E transiciones')
  await page.locator('nav button').nth(1).click()
  await expect(page.locator('#app')).toHaveClass(/rsin/)
  await expect(page.locator('#app')).not.toHaveClass(/rsin/, { timeout: 2000 })
  await page.evaluate(() => render())
  expect(await page.evaluate(() => document.getElementById('app').classList.contains('rsin'))).toBe(false)
})
