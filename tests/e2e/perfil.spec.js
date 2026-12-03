import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('la pantalla de Perfil muestra la cuenta local', async ({ page }) => {
  await createLocalAccount(page, 'E2E perfil')
  await page.locator('nav button[data-a="tab"][data-v="perfil"]').click()

  await expect(page.locator('nav button.on[data-a="tab"][data-v="perfil"]')).toBeVisible()
  await expect(page.locator('main .card').filter({ hasText: 'E2E perfil' }).first())
    .toContainText('e2e-perfil@reto.test')
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible()
})
