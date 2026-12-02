export async function createLocalAccount(page, name) {
  const alias = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

  await page.goto('/juego/Reto-Saber.html')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await page.locator('#nm').fill(name)
  await page.locator('#em').fill(`e2e-${alias}@reto.test`)
  await page.locator('#pw').fill('Clave123')
  await page.locator('#cn').check()
  await page.locator('button[data-a="new"]').click()
  await page.waitForFunction(() => {
    try { return S.view === 'app' } catch (error) { return false }
  }, null, { timeout: 15000 })

  const saltar = page.locator('button[data-a="rs52skip"]')
  try {
    await saltar.waitFor({ state: 'visible', timeout: 5000 })
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error
  }
  if (await saltar.isVisible()) await saltar.click()
  await page.locator('nav').waitFor()
}
